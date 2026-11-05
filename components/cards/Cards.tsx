'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import type { Language } from '@/lib/languages';
import Icon from '@/components/ui/Icon';
import Dragon from '@/components/ui/Dragon';
import { DragonWait } from '@/components/ui/Waiting';
import { maybeEmote } from '@/components/ui/Emote';
import { BasicMark } from '@/components/ui/BasicSweep';
import { useStanding } from '@/components/ui/Standing';
import RestingCard from '@/components/talk/RestingCard';
import Ring from '@/components/cards/Ring';
import { ECHO_WAIT_MS, useSitting } from '@/components/cards/useSitting';
import { Problem } from '@/components/ui/Problem';

// The cards screen: the cue, a ring for thinking time, the phrase and how it
// sounds, then the repeat window. No back button (Jack, 2026-10-15): talk sits
// where the cards button sits on talk, and the deck is one tap away.

export default function Cards({
  lang,
  languages,
  thinkingMs,
}: {
  lang: Language;
  languages: Language[];
  thinkingMs: number | null;
}) {
  const { saw } = useStanding();
  const s = useSitting(lang.code, thinkingMs, saw);
  // The dragon reacts to a card now and then (components/ui/Emote.tsx): a
  // right answer is happy, a run of them is a celebration, a miss is a little sad.
  const streak = useRef(0);
  useEffect(() => {
    if (s.gotIt === null) return;
    streak.current = s.gotIt ? streak.current + 1 : 0;
    maybeEmote(!s.gotIt ? 'sad' : streak.current >= 3 ? 'excited' : 'happy');
  }, [s.gotIt]);
  const showCue = s.step === 'call' || s.step === 'listening' || s.step === 'paused';
  const showAnswer = s.step === 'answer' || s.step === 'echo';

  return (
    <div
      className="mx-auto flex min-h-dvh max-w-xl flex-col px-5"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
      }}
    >
      <header className="flex items-center gap-2 pb-4">
        <div className="flex min-w-0 gap-1.5 overflow-x-auto py-1">
          {languages.map((l) => (
            <Link
              key={l.code}
              href={`/cards?lang=${l.code}`}
              className={`choice ${l.code === lang.code ? 'choice-on' : ''}`}
            >
              {l.label}
            </Link>
          ))}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1 text-ink-faint">
          <BasicMark />
          {s.count.total > 0 && s.step !== 'done' && (
            <span className="font-mono text-sm tabular-nums">
              {s.count.done}/{s.count.total}
            </span>
          )}
          <Link
            href={`/cards/deck?lang=${lang.code}`}
            onClick={() => s.pause()}
            className="rounded-full p-2"
            aria-label="deck"
          >
            <Icon name="list" />
          </Link>
          <Link href="/" onClick={() => s.pause()} className="rounded-full p-2" aria-label="talk">
            <Icon name="talk" />
          </Link>
          <Link
            href="/settings"
            onClick={() => s.pause()}
            className="rounded-full p-2"
            aria-label="settings"
          >
            <Icon name="gear" />
          </Link>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
        {s.resting && <RestingCard why={s.resting} onClose={() => s.resume()} />}
        {s.step === 'start' && (
          <>
            <Dragon mood="idle" size={120} perch className="md:h-40 md:w-40" />
            <button
              type="button"
              onClick={() => void s.start()}
              className="btn btn-round h-28 w-28"
              aria-label="Start"
            >
              <Icon name="play" size={40} />
            </button>
          </>
        )}
        {s.step === 'loading' && <DragonWait />}
        {s.step === 'writing' && (
          <DragonWait>
            <p>Writing your cards… about a minute.</p>
          </DragonWait>
        )}
        {s.step === 'error' && (
          <button
            type="button"
            onClick={() => void s.start()}
            className="flex items-center gap-2 text-warn"
          >
            <Icon name="warn" /> Something went wrong (cards or microphone). Try again
          </button>
        )}
        {s.step === 'done' && (
          <div className="flex flex-col items-center gap-6">
            <Dragon mood="cheer" size={120} />
            <button type="button" onClick={() => void s.start()} className="btn btn-quiet">
              More cards
            </button>
          </div>
        )}

        {s.card && showCue && !s.resting && (
          <div className="flex flex-col items-center gap-10">
            <p className="font-display text-4xl leading-tight">{s.card.cue}</p>
            {s.step === 'listening' ? (
              <div className="flex flex-col items-center gap-3">
                <Ring ms={thinkingMs} running={s.thinking} speaking={s.speaking} onDone={s.done} />
                <p className={'text-sm text-ink-faint ' + (s.thinking ? 'invisible' : '')}>
                  Tap the mic when you’re done
                </p>
              </div>
            ) : (
              <div className="flex h-28 w-28 items-center justify-center rounded-full bg-sunk text-ink-faint">
                <Icon name="mic" size={34} />
              </div>
            )}
          </div>
        )}

        {s.card && showAnswer && (
          <div className="flex flex-col items-center gap-4">
            <p className="text-lg text-ink-faint">{s.card.cue}</p>
            {s.said && <p className="text-ink-faint italic">“{s.said}”</p>}
            <p className="font-display text-5xl leading-tight">{s.card.phrase}</p>
            {s.card.sounds && <p className="text-xl text-ink-soft">{s.card.sounds}</p>}
            <span className={`h-7 ${s.gotIt ? 'text-accent' : 'text-ink-faint'}`}>
              {s.gotIt !== null && <Icon name={s.gotIt ? 'check' : 'retry'} size={26} />}
            </span>
            {s.step === 'echo' && (
              <div className="mt-2 flex flex-col items-center gap-2 text-ink-faint">
                <Ring
                  ms={ECHO_WAIT_MS}
                  running={!s.speaking}
                  speaking={s.speaking}
                  size={56}
                  onDone={s.done}
                />
                <p className="text-sm">Say it back as many times as you like</p>
              </div>
            )}
          </div>
        )}
      </main>

      <Problem reason={s.unsaved} again={s.retryUnsaved} className="mb-3 text-center" />

      {s.card && !['start', 'done', 'writing', 'loading'].includes(s.step) && !s.resting && (
        <footer className="flex gap-3">
          {s.step === 'paused' ? (
            <button type="button" onClick={() => void s.resume()} className="btn btn-lg flex-1">
              Resume
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={s.pause}
                className="btn btn-quiet btn-round h-14 w-14"
                aria-label="Pause"
              >
                <Icon name="stop" size={20} />
              </button>
              <button
                type="button"
                onClick={s.skip}
                disabled={!['call', 'listening', 'answer', 'echo'].includes(s.step)}
                className="btn btn-quiet btn-lg flex-1"
              >
                {s.step === 'echo' || s.step === 'answer' ? 'Next' : 'Tell me'}
              </button>
            </>
          )}
        </footer>
      )}
    </div>
  );
}
