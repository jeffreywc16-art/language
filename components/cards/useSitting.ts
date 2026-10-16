'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { cardSitting, reviewCard, type CardView } from '@/app/actions/cards';
import {
  nextCard,
  progress,
  recordAnswer,
  settleAnswer,
  startSitting,
  type Sitting,
} from '@/lib/cards/sitting';
import type { Tier } from '@/lib/ai/stacks';
import { Mic } from '@/components/audio/mic';
import { speaker } from '@/components/audio/speaker';
import type { Resting } from '@/components/talk/types';

// Call and response, hands-free (ported from Echo): the cue is said in their
// home language, the mic opens by itself, they answer with whatever they have,
// and the phrase plays the moment they stop (the check runs in the background,
// so they never wait on the transcriber). Then they can say it back as often as
// they like. lib/cards/sitting.ts decides what comes up next.

export type Step =
  | 'start'
  | 'loading'
  | 'writing'
  | 'call'
  | 'listening'
  | 'answer'
  | 'echo'
  | 'paused'
  | 'done'
  | 'error';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** How long the check may lag behind the repeats before the card moves on unjudged. */
const CHECK_GRACE_MS = 2500;
const MAX_ECHOES = 8;
/** The repeat window waits this long for them to start saying it back. */
export const ECHO_WAIT_MS = 4000;

type Checked =
  { text: string; ok: boolean; tier?: Tier } | 'resting-your-day' | 'resting-everyone' | null;

function check(clip: Blob, cardId: string): Promise<Checked> {
  const form = new FormData();
  form.append('audio', clip, 'answer.wav');
  form.append('cardId', cardId);
  return fetch('/api/cards/attempt', { method: 'POST', body: form })
    .then(async (r) => {
      if (r.status === 429)
        return (await r.text()).endsWith('everyone') ? 'resting-everyone' : 'resting-your-day';
      return r.ok ? ((await r.json()) as { text: string; ok: boolean; tier?: Tier }) : null;
    })
    .catch(() => null);
}

export function useSitting(lang: string, thinkingMs: number | null, sawTier: (t: Tier) => void) {
  const [step, setStep] = useState<Step>('start');
  const [card, setCard] = useState<CardView | null>(null);
  const [said, setSaid] = useState('');
  const [gotIt, setGotIt] = useState<boolean | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [count, setCount] = useState({ done: 0, total: 0 });
  const [resting, setResting] = useState<Resting | null>(null);
  const cardsById = useRef(new Map<string, CardView>());
  const sit = useRef<Sitting | null>(null);
  const run = useRef(0);
  const skip = useRef<AbortController | null>(null);
  /** The card on screen, so a late check never lands on the next one. */
  const showing = useRef<string | null>(null);
  /** One mic for the whole sitting (components/audio/mic.ts says why). */
  const mic = useRef<Mic | null>(null);

  useEffect(
    () => () => {
      run.current++;
      mic.current?.close();
    },
    [],
  );

  const refill = useCallback(
    () =>
      fetch('/api/cards/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang }),
      }).then((r) => (r.ok ? (r.json() as Promise<{ added: number }>) : null)),
    [lang],
  );

  async function load(): Promise<boolean> {
    setStep('loading');
    let r = await cardSitting(lang);
    if (r.ok && !r.value.length) {
      setStep('writing');
      if (!(await refill().catch(() => null))) return (setStep('error'), false);
      r = await cardSitting(lang);
    } else void refill().catch(() => {});
    if (!r.ok) return (setStep('error'), false);
    cardsById.current = new Map(r.value.map((c) => [c.id, c]));
    sit.current = startSitting(r.value);
    setCount(progress(sit.current));
    if (!r.value.length) setStep('done');
    return r.value.length > 0;
  }

  function finish(s: Sitting, id: string) {
    const e = s.entries.find((x) => x.id === id);
    if (e) void reviewCard(id, !e.missed).catch(() => {});
  }

  function stopFor(why: Resting) {
    run.current++;
    skip.current?.abort();
    speaker.stop();
    setResting(why);
    setStep('paused');
  }

  async function loop() {
    const token = ++run.current;
    const live = () => run.current === token;
    const s = sit.current!;
    for (;;) {
      if (!live()) return;
      const id = nextCard(s);
      if (!id) break;
      const c = cardsById.current.get(id)!;
      showing.current = c.id;
      setCard(c);
      setSaid('');
      setGotIt(null);

      setStep('call');
      speaker.prefetch(c.phrase, lang);
      await speaker.sayInTurn(`cue|${c.id}`, c.cue, c.cueLanguage);
      if (!live()) return;

      setStep('listening');
      setThinking(true);
      skip.current = new AbortController();
      const clip = await mic
        .current!.listen({
          signal: skip.current.signal,
          onLevel: setSpeaking,
          onSpeech: () => setThinking(false),
          noSpeechMs: thinkingMs,
        })
        .catch(() => null);
      setThinking(false);
      setSpeaking(false);
      if (!live()) return;

      // The phrase plays at once; the check catches up. A check that lands
      // after the card moved on still counts for this card (settleAnswer).
      let verdict: boolean | null = clip ? null : false;
      let recorded = false;
      const checked = clip
        ? check(clip.wav, c.id).then((r) => {
            if (r === 'resting-your-day' || r === 'resting-everyone')
              return stopFor(r === 'resting-everyone' ? 'everyone' : 'your-day');
            if (!r) return;
            if (r.tier) sawTier(r.tier);
            if (showing.current === c.id) {
              setSaid(r.text);
              setGotIt(r.ok);
            }
            if (!recorded) verdict = r.ok;
            else if (settleAnswer(s, c.id, r.ok)) {
              finish(s, c.id);
              setCount(progress(s));
            }
          })
        : Promise.resolve();
      if (!clip) setGotIt(false);
      setStep('answer');
      await speaker.sayInTurn(`card|${c.id}`, c.phrase, lang);
      if (!live()) return;

      // Say it back as often as they like; the phrase answers each time.
      setStep('echo');
      for (let i = 0; i < MAX_ECHOES && live(); i++) {
        skip.current = new AbortController();
        const again = await mic
          .current!.listen({
            signal: skip.current.signal,
            onLevel: setSpeaking,
            noSpeechMs: ECHO_WAIT_MS,
          })
          .catch(() => null);
        setSpeaking(false);
        if (!again || !live()) break;
        await speaker.sayInTurn(`card|${c.id}`, c.phrase, lang);
      }
      if (!live()) return;

      await Promise.race([checked, wait(CHECK_GRACE_MS)]);
      recorded = true;
      if (recordAnswer(s, c.id, verdict)) finish(s, c.id);
      setCount(progress(s));
      // Keep new cards ahead of them.
      if (c.isNew) void refill().catch(() => {});
    }
    if (live()) setStep('done');
  }

  async function openMic(): Promise<boolean> {
    if (mic.current) return true;
    try {
      mic.current = await Mic.open();
      return true;
    } catch {
      setStep('error');
      return false;
    }
  }

  async function start() {
    speaker.unlock();
    setResting(null);
    if (!(await openMic())) return;
    if (await load()) void loop();
  }

  async function resume() {
    speaker.unlock();
    setResting(null);
    if (await openMic()) void loop();
  }

  function pause() {
    run.current++;
    skip.current?.abort();
    speaker.stop();
    setSpeaking(false);
    setThinking(false);
    mic.current?.close();
    mic.current = null;
    setStep('paused');
  }

  return {
    step,
    card,
    said,
    gotIt,
    speaking,
    thinking,
    count,
    resting,
    start,
    resume,
    pause,
    /** "Tell me" while thinking, "Next" while repeating. */
    skip: () => skip.current?.abort(),
  };
}
