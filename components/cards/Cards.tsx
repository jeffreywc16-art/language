'use client';

import Link from 'next/link';
import type { Language } from '@/lib/languages';
import Icon from '@/components/ui/Icon';
import Going from '@/components/ui/Going';
import { BasicMark } from '@/components/ui/BasicSweep';
import { useStanding } from '@/components/ui/Standing';
import RestingCard from '@/components/talk/RestingCard';
import Ring from '@/components/cards/Ring';
import { ECHO_WAIT_MS, useSitting } from '@/components/cards/useSitting';

// The cards screen: the cue, a ring for thinking time, the phrase and how it
// sounds, then the repeat window. No back button (Jack, 2026-10-15); the deck
// is one tap away.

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
        <Link
          href="/"
          onClick={() => s.pause()}
          className="press rounded-full p-2 text-ink-faint"
          aria-label="Back"
        >
          <Going>
            <Icon name="back" />
          </Going>
        </Link>
        <div className="flex min-w-0 gap-1 overflow-x-auto rounded-full bg-sunk p-1">
          {languages.map((l) => (
            <Link
              key={l.code}
              href={`/cards?lang=${l.code}`}
              className={`press shrink-0 rounded-full px-3.5 py-1.5 text-sm ${l.code === lang.code ? 'bg-card text-ink shadow-sm' : 'text-ink-faint'}`}
            >
              <Going>{l.label}</Going>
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
            className="press rounded-full p-2"
            aria-label="deck"
          >
            <Going>
              <Icon name="list" />
            </Going>
          </Link>
          <Link
            href="/settings"
            onClick={() => s.pause()}
            className="press rounded-full p-2"
            aria-label="settings"
          >
            <Going>
              <Icon name="gear" />
            </Going>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
        {s.resting && <RestingCard why={s.resting} onClose={() => s.resume()} />}
        {s.step === 'start' && (
          <button
            type="button"
            onClick={() => void s.start()}
            className="press flex h-28 w-28 items-center justify-center rounded-full bg-accent text-accent-ink shadow-lift"
            aria-label="Start"
          >
            <Icon name="play" size={40} />
          </button>
        )}
        {s.step === 'loading' && <span className="spinner text-ink-faint" />}
        {s.step === 'writing' && (
          <div className="flex flex-col items-center gap-4 text-ink-faint">
            <span className="spinner" />
            <p>Writing your cards… about a minute.</p>
          </div>
        )}
        {s.step === 'error' && (
          <button
            type="button"
            onClick={() => void s.start()}
            className="press flex items-center gap-2 text-warn"
          >
            <Icon name="warn" /> Something went wrong (cards or microphone). Try again
          </button>
        )}
        {s.step === 'done' && (
          <div className="flex flex-col items-center gap-6">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Icon name="check" size={36} />
            </span>
            <button
              type="button"
              onClick={() => void s.start()}
              className="press rounded-full bg-sunk px-6 py-3"
            >
              More cards
            </button>
          </div>
        )}

        {s.card && showCue && !s.resting && (
          <div className="fade-in flex flex-col items-center gap-10">
            <p className="font-display text-4xl leading-tight">{s.card.cue}</p>
            {s.step === 'listening' ? (
              <Ring ms={thinkingMs} running={s.thinking} speaking={s.speaking} />
            ) : (
              <div className="flex h-28 w-28 items-center justify-center rounded-full bg-sunk text-ink-faint">
                <Icon name="mic" size={34} />
              </div>
            )}
          </div>
        )}

        {s.card && showAnswer && (
          <div className="fade-in flex flex-col items-center gap-4">
            <p className="text-lg text-ink-faint">{s.card.cue}</p>
            {s.said && <p className="text-ink-faint italic">“{s.said}”</p>}
            <p className="font-display text-5xl leading-tight">{s.card.phrase}</p>
            {s.card.sounds && <p className="text-xl text-ink-soft">{s.card.sounds}</p>}
            <span className={`h-7 ${s.gotIt ? 'text-accent' : 'text-ink-faint'}`}>
              {s.gotIt !== null && <Icon name={s.gotIt ? 'check' : 'retry'} size={26} />}
            </span>
            {s.step === 'echo' && (
              <div className="mt-2 flex flex-col items-center gap-2 text-ink-faint">
                <Ring ms={ECHO_WAIT_MS} running={!s.speaking} speaking={s.speaking} size={56} />
                <p className="text-sm">Say it back as many times as you like</p>
              </div>
            )}
          </div>
        )}
      </main>

      {s.card && !['start', 'done', 'writing', 'loading'].includes(s.step) && !s.resting && (
        <footer className="flex gap-3">
          {s.step === 'paused' ? (
            <button
              type="button"
              onClick={() => void s.resume()}
              className="press h-14 flex-1 rounded-full bg-accent text-lg font-medium text-accent-ink"
            >
              Resume
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={s.pause}
                className="press flex h-14 w-14 items-center justify-center rounded-full bg-sunk text-ink-soft"
                aria-label="Pause"
              >
                <Icon name="stop" size={20} />
              </button>
              <button
                type="button"
                onClick={s.skip}
                disabled={!['call', 'listening', 'answer', 'echo'].includes(s.step)}
                className="press h-14 flex-1 rounded-full bg-card text-lg shadow-sm disabled:opacity-40"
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
