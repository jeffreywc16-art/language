'use client';

import { useLayoutEffect, useRef } from 'react';
import type { Mark, Segment, Word } from '@/lib/db/schema';
import Icon from '@/components/ui/Icon';
import { groupWords, paint, shownMarks, type Lines, type Painted } from '@/lib/talk/marks';
import { speaker } from '@/components/audio/speaker';
import type { Line } from '@/components/talk/types';
import { shownSegments } from '@/lib/talk/segments';

// The conversation as subtitles. Any word with a meaning can be tapped (the
// word sheet says it); nothing here is in the home language except what they
// themselves said. Words that mean the same thing across a turn carry one blue
// line, every time they appear (Jack, 2026-11-05: the coloured cards were too
// much); a tap on one shows its partners above it, "sad · 难过".

/** One turn's words and pairs, and which lined word has its partners showing. */
export type Pairing = {
  text: Lines;
  marks: { said: Mark[]; recast: Mark[]; reply: Mark[] };
  tip: string | null;
  onTip: (id: string | null) => void;
};

/** The turn a line belongs to: what they said, its recast, and the reply after. */
export function turnOf(lines: Line[], i: number): Pick<Pairing, 'text' | 'marks'> {
  const l = lines[i];
  const user = l.role === 'user' ? l : lines[i - 1]?.role === 'user' ? lines[i - 1] : undefined;
  const reply =
    l.role === 'partner' ? l : lines[i + 1]?.role === 'partner' ? lines[i + 1] : undefined;
  return {
    text: { said: user?.text ?? '', recast: user?.recast ?? '', reply: reply?.text ?? '' },
    marks: {
      said: shownMarks(user?.marks, 'said'),
      recast: shownMarks(user?.marks, 'recast'),
      reply: shownMarks(reply?.marks, 'reply'),
    },
  };
}

/**
 * A lined word's partners, above it, kept on the screen: shifted in from an
 * edge, and below the word when the header leaves no room above.
 */
function Tip({ words }: { words: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const tip = ref.current!;
    const word = tip.parentElement!.getBoundingClientRect();
    const gutter = 12;
    const left = word.left + word.width / 2 - tip.offsetWidth / 2;
    const right = window.innerWidth - gutter - (left + tip.offsetWidth);
    tip.style.marginLeft = Math.max(gutter - left, Math.min(0, right)) + 'px';
    const roof = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
    tip.classList.toggle('pair-tip-below', word.top - tip.offsetHeight - 6 < roof);
  }, []);
  return (
    <span ref={ref} className="pair-tip" role="status">
      {words}
    </span>
  );
}

/** Pieces of text; a lined one is a button that shows its partners. */
function Paint({ pieces, id, pairing }: { pieces: Painted[]; id: string; pairing: Pairing }) {
  return (
    <>
      {pieces.map((p) => {
        if (p.g === null) return <span key={p.at}>{p.t}</span>;
        const me = id + p.at;
        return (
          <button
            key={p.at}
            type="button"
            onClick={() => pairing.onTip(pairing.tip === me ? null : me)}
            className="pair"
          >
            {p.t}
            {pairing.tip === me && (
              <Tip words={groupWords(pairing.text, pairing.marks, p.g).join(' · ')} />
            )}
          </button>
        );
      })}
    </>
  );
}

function Words({
  text,
  segments,
  marks,
  id,
  pairing,
  onTap,
}: {
  text: string;
  segments?: Segment[] | null;
  marks: Mark[];
  id: string;
  pairing: Pairing;
  onTap: (w: Word, said: string) => void;
}) {
  const shown = shownSegments(segments);
  if (!shown) return <Paint pieces={paint(text, 0, marks)} id={id} pairing={pairing} />;
  const starts = shown.map((_, i) => shown.slice(0, i).reduce((n, x) => n + x.t.length, 0));
  return (
    <>
      {shown.map((s, i) => {
        const pieces = paint(s.t, starts[i], marks);
        // A lined word shows its partners instead of the word sheet.
        return s.w && pieces.every((p) => p.g === null) ? (
          <button
            key={i}
            type="button"
            onClick={() => onTap(s.w!, s.t)}
            className="word rounded-sm decoration-accent/40 decoration-dotted underline-offset-[5px] hover:underline active:bg-accent-soft"
          >
            {s.t}
          </button>
        ) : (
          <Paint key={i} pieces={pieces} id={id} pairing={pairing} />
        );
      })}
    </>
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
  pairing,
  onTap,
  onRetry,
  onDiscard,
}: {
  line: Line;
  lang: string;
  speaking: boolean;
  /** New in this sitting, so it lands; lines already there when the screen opened sit still. */
  arrive: boolean;
  /** Its turn's pairs; the failed opening line has none. */
  pairing?: Pairing;
  onTap: (w: Word, said: string) => void;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  if (line.failed || !pairing)
    return <Failed line={line} onRetry={onRetry} onDiscard={onDiscard} />;

  if (line.role === 'user')
    return (
      <div
        className={`flex flex-col items-end gap-1.5 pl-10 text-right ${arrive ? 'land-you' : ''}`}
      >
        {line.pending && !line.text ? (
          <span className="dots text-ink-faint" />
        ) : (
          <p className="text-[15px] leading-snug text-ink-faint">
            <Paint
              pieces={paint(line.text, 0, pairing.marks.said)}
              id={line.key + '|said|'}
              pairing={pairing}
            />
          </p>
        )}
        {line.recast && (
          <p className="font-display text-xl leading-relaxed font-medium text-ink-soft">
            <Words
              text={line.recast}
              segments={line.recastSegments}
              marks={pairing.marks.recast}
              id={line.key + '|recast|'}
              pairing={pairing}
              onTap={onTap}
            />
            <Controls text={line.recast} k={`${line.key}|recast`} lang={lang} />
          </p>
        )}
      </div>
    );

  return (
    <div className={`pr-6 ${arrive ? 'land-friend' : ''}`}>
      <p className="font-display text-[27px] leading-[1.45] font-medium">
        <Words
          text={line.text}
          segments={line.segments}
          marks={pairing.marks.reply}
          id={line.key + '|reply|'}
          pairing={pairing}
          onTap={onTap}
        />
        {!line.pending && <Controls text={line.text} k={line.key} lang={lang} />}
      </p>
      {speaking && (
        <span className="mt-1.5 block h-1.5 w-12 animate-pulse rounded-full bg-accent" />
      )}
    </div>
  );
}
