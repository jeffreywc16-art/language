'use client';

import type { Mark, Segment, Word } from '@/lib/db/schema';
import Icon from '@/components/ui/Icon';
import Dragon from '@/components/ui/Dragon';
import { paint, pairsOf, shownMarks, type Painted } from '@/lib/talk/marks';
import { speaker } from '@/components/audio/speaker';
import type { Line } from '@/components/talk/types';
import { shownSegments } from '@/lib/talk/segments';

// The conversation as cards, after the "how it works" drawing (Jack,
// 2026-11-05): what you said with the native speaker's version under it, and
// your friend's reply beside the dragon, whose face shows the moment. Words
// that mean the same thing across a turn share a colour (lib/talk/marks.ts),
// and under the recast each pair is spelled out: what you said, what it
// became. Any word with a meaning can be tapped (the word sheet says it);
// nothing here is in the home language except what they themselves said.

/** Pieces of text, each in its pair's colour or plain. */
function Paint({ pieces }: { pieces: Painted[] }) {
  return (
    <>
      {pieces.map((p, i) =>
        p.g === null ? (
          <span key={i}>{p.t}</span>
        ) : (
          <span key={i} className={'pair pair-' + (p.g % 5)}>
            {p.t}
          </span>
        ),
      )}
    </>
  );
}

function Words({
  text,
  segments,
  marks = [],
  onTap,
}: {
  text: string;
  segments?: Segment[] | null;
  marks?: Mark[];
  onTap: (w: Word, said: string) => void;
}) {
  const shown = shownSegments(segments);
  if (!shown) return <Paint pieces={paint(text, 0, marks)} />;
  const starts = shown.map((_, i) => shown.slice(0, i).reduce((n, x) => n + x.t.length, 0));
  return (
    <>
      {shown.map((s, i) => {
        const pieces = paint(s.t, starts[i], marks);
        return s.w ? (
          <button
            key={i}
            type="button"
            onClick={() => onTap(s.w!, s.t)}
            className="word rounded-sm decoration-accent/40 decoration-dotted underline-offset-[5px] hover:underline active:bg-accent-soft"
          >
            <Paint pieces={pieces} />
          </button>
        ) : (
          <Paint key={i} pieces={pieces} />
        );
      })}
    </>
  );
}

/** Each pair under the recast: what they said, and what it became. */
function Pairs({ line }: { line: Line }) {
  const pairs = pairsOf(
    { said: line.text, recast: line.recast ?? '' },
    shownMarks(line.marks, 'said'),
    shownMarks(line.marks, 'recast'),
  );
  if (!pairs.length) return null;
  return (
    <div className="mt-3 flex flex-wrap justify-end gap-2">
      {pairs.map((p) => (
        <span key={p.g} className="pair-chip">
          <span className={'pair pair-' + (p.g % 5)}>{p.theirs}</span>
          <span className="text-ink-faint">→</span>
          <span className={'pair pair-' + (p.g % 5)}>{p.recast}</span>
        </span>
      ))}
    </div>
  );
}

/** Play again, or again slower: the same audio at a lower rate, pitch kept. */
function Controls({ text, k, lang }: { text: string; k: string; lang: string }) {
  return (
    <span className="ml-1 inline-flex translate-y-1 gap-0.5 align-baseline text-ink-faint">
      <button
        type="button"
        onClick={() => speaker.say(k, text, lang, 1)}
        className="rounded-full p-1.5 active:scale-95"
        aria-label="▶"
      >
        <Icon name="play" size={16} />
      </button>
      <button
        type="button"
        onClick={() => speaker.say(k, text, lang, 0.75)}
        className="rounded-full p-1.5 active:scale-95"
        aria-label="0.75×"
      >
        <Icon name="slow" size={18} />
      </button>
    </span>
  );
}

function Failed({
  line,
  onRetry,
  onDiscard,
}: {
  line: Line;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  return (
    <div className={`flex items-center gap-2 ${line.role === 'user' ? 'justify-end' : ''}`}>
      {line.text && <p className="text-ink-faint">{line.text}</p>}
      <span className="text-warn">
        <Icon name="warn" />
      </span>
      <button
        type="button"
        onClick={onRetry}
        className="btn btn-quiet btn-round btn-sm w-9"
        aria-label="↻"
      >
        <Icon name="retry" />
      </button>
      {line.role === 'user' && (
        <button
          type="button"
          onClick={onDiscard}
          className="rounded-full p-2.5 text-ink-faint active:scale-95"
          aria-label="×"
        >
          <Icon name="trash" size={18} />
        </button>
      )}
    </div>
  );
}

export function LineView({
  line,
  lang,
  speaking,
  arrive,
  latest = false,
  onTap,
  onRetry,
  onDiscard,
}: {
  line: Line;
  lang: string;
  speaking: boolean;
  /** New in this sitting, so it lands; lines already there when the screen opened sit still. */
  arrive: boolean;
  /** The newest reply: only its dragon breathes. */
  latest?: boolean;
  onTap: (w: Word, said: string) => void;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  if (line.failed) return <Failed line={line} onRetry={onRetry} onDiscard={onDiscard} />;

  if (line.role === 'user')
    return (
      <div className={'flex justify-end pl-8 ' + (arrive ? 'land-you' : '')}>
        <div className="talk-you max-w-full px-4 py-3 text-right">
          {line.pending && !line.text ? (
            <span className="dots text-ink-faint" />
          ) : (
            <p className="text-[15px] leading-relaxed text-ink-soft">
              <Paint pieces={paint(line.text, 0, shownMarks(line.marks, 'said'))} />
            </p>
          )}
          {line.recast && (
            <div className="mt-2 border-t-2 border-line pt-2">
              <p className="font-display text-xl leading-relaxed font-medium">
                <Words
                  text={line.recast}
                  segments={line.recastSegments}
                  marks={shownMarks(line.marks, 'recast')}
                  onTap={onTap}
                />
                <Controls text={line.recast} k={line.key + '|recast'} lang={lang} />
              </p>
              <Pairs line={line} />
            </div>
          )}
        </div>
      </div>
    );

  return (
    <div className={'flex items-start gap-2 pr-4 ' + (arrive ? 'land-friend' : '')}>
      <Dragon size={46} face={line.feeling ?? 'calm'} still={!latest} className="mt-1 shrink-0" />
      <div className="panel min-w-0 px-4 py-3">
        <p className="font-display text-[25px] leading-[1.45] font-medium">
          <Words
            text={line.text}
            segments={line.segments}
            marks={shownMarks(line.marks, 'reply')}
            onTap={onTap}
          />
          {!line.pending && <Controls text={line.text} k={line.key} lang={lang} />}
        </p>
        {speaking && (
          <span className="mt-1.5 block h-1.5 w-12 animate-pulse rounded-full bg-accent" />
        )}
      </div>
    </div>
  );
}
