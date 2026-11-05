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
import type { Resting } from '@/lib/money/math';
import { PATIENCE, reach, restingOf, settled } from '@/lib/result';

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

/** What the checker heard, or why basic mode is resting, or nothing (it failed). */
type Checked = { text: string; ok: boolean; tier?: Tier } | Resting | null;

async function check(clip: Blob, cardId: string): Promise<Checked> {
  const form = new FormData();
  form.append('audio', clip, 'answer.wav');
  form.append('cardId', cardId);
  const r = await reach('/api/cards/attempt', { method: 'POST', body: form }, PATIENCE.cardCheck);
  if (!r.ok) return restingOf(r.code);
  // `ok` here is whether it was heard right, not whether the call worked.
  return r.data.json().catch(() => null) as Promise<{
    text: string;
    ok: boolean;
    tier?: Tier;
  } | null>;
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
  /** Why how a card went couldn't be saved; those reviews wait in `unsaved` for a retry. */
  const [unsavedWhy, setUnsavedWhy] = useState<string | null>(null);
  const unsaved = useRef(new Map<string, { clean: boolean; from: number }>());
  const cardsById = useRef(new Map<string, CardView>());
  const sit = useRef<Sitting | null>(null);
  const run = useRef(0);
  const skip = useRef<AbortController | null>(null);
  /** A tap on the mic: they're done talking. */
  const doneTalking = useRef<AbortController | null>(null);
  /**
   * What the button asked for, whenever it was pressed (Jack, 2026-10-16: it
   * only worked while the mic was open, so a press during speech was lost).
   * "Tell me" while the cue plays or the mic waits; "Next" from the answer on.
   */
  const want = useRef<'tell' | 'next' | null>(null);
  const asking = useRef(true);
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

  /** More cards written; the failure when they couldn't be. */
  const refill = useCallback(
    () =>
      reach(
        '/api/cards/write',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lang }),
        },
        PATIENCE.cardWrite,
      ),
    [lang],
  );

  async function load(): Promise<boolean> {
    setStep('loading');
    let r = await settled(cardSitting(lang));
    if (r.ok && !r.data.length) {
      setStep('writing');
      const wrote = await refill();
      if (!wrote.ok) {
        // Basic mode used up for today is a rest, not a failure.
        // There is no sitting yet, so it rests at the start, with the mic closed.
        const why = restingOf(wrote.code);
        if (!why) return (setStep('error'), false);
        mic.current?.close();
        mic.current = null;
        setResting(why);
        setStep('start');
        return false;
      }
      r = await settled(cardSitting(lang));
    } else void refill();
    if (!r.ok) return (setStep('error'), false);
    cardsById.current = new Map(r.data.map((c) => [c.id, c]));
    sit.current = startSitting(r.data);
    setCount(progress(sit.current));
    if (!r.data.length) setStep('done');
    return r.data.length > 0;
  }

  /** Moves the card on the ladder; a failure says so and waits for Try again. */
  async function save(id: string, clean: boolean, from: number) {
    const r = await settled(reviewCard(id, clean, from));
    if (r.ok) unsaved.current.delete(id);
    else unsaved.current.set(id, { clean, from });
    setUnsavedWhy((was) => (r.ok ? (unsaved.current.size ? was : null) : r.reason));
  }

  function finish(s: Sitting, id: string) {
    const e = s.entries.find((x) => x.id === id);
    const c = cardsById.current.get(id);
    if (e && c) void save(id, !e.missed, c.step);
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
      want.current = null;
      asking.current = true;

      setStep('call');
      speaker.prefetch(c.phrase, lang);
      await speaker.sayInTurn(`cue|${c.id}`, c.cue, c.cueLanguage);
      if (!live()) return;

      setStep('listening');
      setThinking(true);
      skip.current = new AbortController();
      doneTalking.current = new AbortController();
      // "Tell me" during the cue skips the listening altogether.
      const clip =
        want.current === 'tell'
          ? null
          : await mic
              .current!.listen({
                signal: skip.current.signal,
                finish: doneTalking.current.signal,
                onLevel: setSpeaking,
                onSpeech: () => setThinking(false),
                noSpeechMs: thinkingMs,
              })
              .catch(() => null);
      asking.current = false;
      setThinking(false);
      setSpeaking(false);
      if (!live()) return;

      // The phrase plays at once; the check catches up. A check that lands
      // after the card moved on still counts for this card (settleAnswer).
      let verdict: boolean | null = clip ? null : false;
      let recorded = false;
      const checked = clip
        ? check(clip.wav, c.id).then((r) => {
            if (typeof r === 'string') return stopFor(r);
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
      for (let i = 0; i < MAX_ECHOES && live() && want.current !== 'next'; i++) {
        skip.current = new AbortController();
        doneTalking.current = new AbortController();
        const again = await mic
          .current!.listen({
            signal: skip.current.signal,
            finish: doneTalking.current.signal,
            onLevel: setSpeaking,
            noSpeechMs: ECHO_WAIT_MS,
          })
          .catch(() => null);
        setSpeaking(false);
        if (!again || !live() || want.current === 'next') break;
        await speaker.sayInTurn(`card|${c.id}`, c.phrase, lang);
      }
      if (!live()) return;

      await Promise.race([checked, wait(CHECK_GRACE_MS)]);
      recorded = true;
      if (recordAnswer(s, c.id, verdict)) finish(s, c.id);
      setCount(progress(s));
      // Keep new cards ahead of them.
      if (c.isNew) void refill();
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
    // Rested before any card was loaded: back to the start.
    if (!sit.current) return setStep('start');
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
    /** Why a card's result wasn't saved, while any wait for Try again. */
    unsaved: unsavedWhy,
    /** Sends every unsaved result again; each moves its card at most once. */
    retryUnsaved: () => {
      for (const [id, v] of unsaved.current) void save(id, v.clean, v.from);
    },
    start,
    resume,
    pause,
    /** A tap on the open mic: done talking, check what was said. */
    done: () => doneTalking.current?.abort(),
    /** "Tell me" while thinking, "Next" while repeating. */
    skip: () => {
      want.current = asking.current ? 'tell' : 'next';
      skip.current?.abort();
      speaker.stop();
    },
  };
}
