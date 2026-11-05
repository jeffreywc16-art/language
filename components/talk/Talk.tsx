'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Word } from '@/lib/db/schema';
import type { Language } from '@/lib/languages';
import { newConversation } from '@/app/actions/talk';
import Icon from '@/components/ui/Icon';
import Dragon from '@/components/ui/Dragon';
import { maybeEmote } from '@/components/ui/Emote';
import { useStanding } from '@/components/ui/Standing';
import { useRecorder } from '@/components/audio/recorder';
import { speaker } from '@/components/audio/speaker';
import { forget, keptFor } from '@/components/audio/kept';
import { LineView, turnOf } from '@/components/talk/Lines';
import MicButton from '@/components/talk/MicButton';
import RestingCard from '@/components/talk/RestingCard';
import TalkHeader from '@/components/talk/TalkHeader';
import WordSheet from '@/components/talk/WordSheet';
import { useTurn } from '@/components/talk/useTurn';
import type { Conv, Line } from '@/components/talk/types';
import type { Resting } from '@/lib/money/math';
import { settled } from '@/lib/result';

// The conversation (ported from Echo). One primary action, the mic; lines read
// like subtitles; any word can be tapped to hear it.

export default function Talk({
  languages,
  initial,
  lastLanguage,
}: {
  languages: Language[];
  initial: { conversation: Conv; lines: Line[] } | null;
  lastLanguage: string;
}) {
  const [conv, setConv] = useState<Conv | null>(initial?.conversation ?? null);
  const [lines, setLines] = useState<Line[]>(initial?.lines ?? []);
  const [choice, setChoice] = useState(initial?.conversation.language ?? lastLanguage);
  const [card, setCard] = useState<Word | null>(null);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [resting, setResting] = useState<Resting | null>(null);
  // A new conversation that couldn't be started: the language it was for,
  // shown as the screen's failure icon with a retry (Lines.tsx), where a
  // failed tap used to look like nothing happened.
  const [startFailed, setStartFailed] = useState<string | null>(null);
  const starting = useRef(false);
  const clips = useRef(new Map<string, Blob>());
  const rec = useRecorder();
  const end = useRef<HTMLDivElement | null>(null);
  // Lines already there when the screen opened don't land again.
  const [opened] = useState(() => new Set(initial?.lines.map((l) => l.key)));
  const { saw } = useStanding();
  const byCode = useMemo(() => new Map(languages.map((l) => [l.code, l])), [languages]);
  const languageOf = useCallback(
    (code: string) => byCode.get(code) ?? languages[0],
    [byCode, languages],
  );
  const lang = languageOf(conv?.language ?? choice);
  // The lined word whose partners are showing; a tap anywhere else closes it.
  const [tip, setTip] = useState<string | null>(null);
  useEffect(() => {
    if (!tip) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.('.pair')) setTip(null);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [tip]);

  const update = useCallback(
    (key: string, patch: Partial<Line>) =>
      setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l))),
    [],
  );
  const append = useCallback((line: Line) => setLines((ls) => [...ls, line]), []);
  const turn = useTurn(languageOf, {
    update,
    append,
    sawTier: saw,
    rest: setResting,
    feel: maybeEmote,
  });

  useEffect(() => {
    if (!speaker) return;
    speaker.onTier = saw;
    return speaker.subscribe((_on, key) => setSpeaking(key));
  }, [saw]);
  // Braces matter: scrollIntoView now returns a promise, which React would take for a cleanup.
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [lines]);

  // A clip kept from a turn that failed earlier comes back with a retry.
  useEffect(() => {
    if (!conv) return;
    void keptFor(conv.id).then((ks) => {
      for (const k of ks) clips.current.set(k.id, k.wav);
      setLines((ls) => [
        ...ls,
        ...ks
          .filter((k) => !ls.some((l) => l.keptId === k.id))
          .map((k) => ({
            key: k.id,
            role: 'user' as const,
            text: '',
            failed: 'heard' as const,
            keptId: k.id,
          })),
      ]);
    });
  }, [conv]);

  async function start(code: string) {
    // A second tap while the first is on its way would start a second conversation.
    if (starting.current) return;
    starting.current = true;
    speaker.unlock();
    speaker.stop();
    setCard(null);
    setStartFailed(null);
    const r = await settled(newConversation(code));
    starting.current = false;
    if (!r.ok) return setStartFailed(code);
    setConv(r.data);
    setChoice(r.data.language);
    setLines([]);
    await turn.run(r.data, null);
  }

  async function mic() {
    if (!conv || turn.busy) return;
    if (rec.recording) {
      const clip = await rec.stop();
      if (clip && clip.seconds > 0.4) {
        const key = `u${Date.now()}`;
        clips.current.set(key, clip.wav);
        await turn.run(conv, clip.wav, { key });
      }
      return;
    }
    speaker.unlock();
    speaker.stop();
    await rec.start().catch(() => {});
  }

  function tap(w: Word, said: string) {
    setCard(w);
    // Says exactly what was tapped ("réunions", not the dictionary "réunion").
    speaker.say(`word|${lang.code}|${said}`, said, lang.code);
  }

  function retry(line: Line) {
    if (!conv) return;
    if (line.role === 'user') {
      const wav = clips.current.get(line.keptId ?? line.key);
      if (wav) void turn.run(conv, wav, { key: line.key, retry: true });
    } else {
      setLines((ls) => ls.filter((l) => l.key !== line.key));
      void turn.run(conv, null);
    }
  }

  async function discard(line: Line) {
    setLines((ls) => ls.filter((l) => l.key !== line.key));
    clips.current.delete(line.keptId ?? line.key);
    await forget(line.keptId ?? line.key);
  }

  const failedStart = startFailed && (
    <LineView
      line={{ key: 'start', role: 'partner', text: '', failed: 'reply' }}
      lang={lang.code}
      speaking={false}
      arrive={false}
      onTap={tap}
      onRetry={() => void start(startFailed)}
      onDiscard={() => setStartFailed(null)}
    />
  );

  const header = (
    <TalkHeader
      languages={languages}
      current={lang.code}
      hasConversation={!!conv}
      onPick={(code) => (conv && conv.language !== code ? void start(code) : setChoice(code))}
      onNew={() => void start(lang.code)}
    />
  );

  if (!conv)
    return (
      <div className="flex min-h-dvh flex-col">
        {header}
        <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 pb-24">
          <div className="flex flex-col items-center gap-2">
            <Dragon mood="idle" size={132} perch className="md:h-44 md:w-44" />
            <p className="font-display text-5xl font-extrabold">{lang.label}</p>
          </div>
          <button
            type="button"
            onClick={() => void start(lang.code)}
            className="btn btn-round h-28 w-28"
            aria-label="start"
          >
            <Icon name="play" size={40} />
          </button>
          {startFailed && failedStart}
        </div>
      </div>
    );

  return (
    <div className="flex min-h-dvh md:h-dvh">
      <div className="flex min-w-0 flex-1 flex-col md:overflow-y-auto">
        {header}
        <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-4 pb-44">
          <div className="flex flex-col gap-6">
            {lines.map((l, i) => (
              <LineView
                key={l.key}
                line={l}
                lang={lang.code}
                speaking={speaking === l.key}
                arrive={!opened.has(l.key)}
                pairing={{ ...turnOf(lines, i), tip, onTip: setTip }}
                onTap={tap}
                onRetry={() => retry(l)}
                onDiscard={() => void discard(l)}
              />
            ))}
            {startFailed && failedStart}
            {resting && <RestingCard why={resting} onClose={() => setResting(null)} />}
          </div>
          <div ref={end} />
        </main>
        <footer
          className="fixed inset-x-0 bottom-0 z-20 flex justify-center bg-gradient-to-t from-paper via-paper/90 to-transparent pt-10 md:right-80"
          style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
        >
          <MicButton
            recording={rec.recording}
            busy={turn.busy}
            seconds={rec.seconds}
            onPress={() => void mic()}
          />
        </footer>
      </div>
      {/* Desktop: the word lives in a margin column. Phone: a sheet. */}
      <aside className="hidden w-80 shrink-0 border-l border-line bg-sunk md:block">
        {card ? <WordSheet word={card} lang={lang.code} /> : null}
      </aside>
      {card && (
        <div className="fixed inset-0 z-30 md:hidden" onClick={() => setCard(null)}>
          <div className="absolute inset-0 bg-black/20" />
          <div
            className="sheet-up absolute inset-x-0 bottom-0 rounded-t-3xl bg-card pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <WordSheet word={card} lang={lang.code} onClose={() => setCard(null)} />
          </div>
        </div>
      )}
    </div>
  );
}
