'use client';

import type { Segment, Word } from '@/lib/db/schema';
import Icon from '@/components/ui/Icon';
import { speaker } from '@/components/audio/speaker';
import type { Line } from '@/components/talk/types';
import { shownSegments } from '@/lib/talk/segments';

// The conversation as subtitles. Any word with a meaning can be tapped (the
// word sheet says it); nothing here is in the home language except what they
// themselves said.

function Words({
  text,
  segments,
  onTap,
}: {
  text: string;
  segments?: Segment[] | null;
  onTap: (w: Word, said: string) => void;
}) {
  const shown = shownSegments(segments);
  if (!shown) return <>{text}</>;
  return (
    <>
      {shown.map((s, i) =>
        s.w ? (
          <button
            key={i}
            type="button"
            onClick={() => onTap(s.w!, s.t)}
            className="word rounded-sm decoration-accent/40 decoration-dotted underline-offset-[5px] hover:underline active:bg-accent-soft"
          >
            {s.t}
          </button>
        ) : (
          <span key={i}>{s.t}</span>
        ),
      )}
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
  onTap,
  onRetry,
  onDiscard,
}: {
  line: Line;
  lang: string;
  speaking: boolean;
  /** New in this sitting, so it lands; lines already there when the screen opened sit still. */
  arrive: boolean;
  onTap: (w: Word, said: string) => void;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  if (line.failed) return <Failed line={line} onRetry={onRetry} onDiscard={onDiscard} />;

  if (line.role === 'user')
    return (
      <div
        className={`flex flex-col items-end gap-1.5 pl-10 text-right ${arrive ? 'land-you' : ''}`}
      >
        {line.pending && !line.text ? (
          <span className="dots text-ink-faint" />
        ) : (
          <p className="text-[15px] leading-snug text-ink-faint">{line.text}</p>
        )}
        {line.recast && (
          <p className="font-display text-xl leading-relaxed font-medium text-ink-soft">
            <Words text={line.recast} segments={line.recastSegments} onTap={onTap} />
            <Controls text={line.recast} k={`${line.key}|recast`} lang={lang} />
          </p>
        )}
      </div>
    );

  return (
    <div className={`pr-6 ${arrive ? 'land-friend' : ''}`}>
      <p className="font-display text-[27px] leading-[1.45] font-medium">
        <Words text={line.text} segments={line.segments} onTap={onTap} />
        {!line.pending && <Controls text={line.text} k={line.key} lang={lang} />}
      </p>
      {speaking && (
        <span className="mt-1.5 block h-1.5 w-12 animate-pulse rounded-full bg-accent" />
      )}
    </div>
  );
}
