'use client';

import type { Word } from '@/lib/db/schema';
import Icon from '@/components/ui/Icon';
import { speaker } from '@/components/audio/speaker';

// A tapped word: the word, its reading, and the word said aloud. Never a
// translation (Echo's rule); pictures were dropped (Jack never used them).
export default function WordSheet({
  word,
  lang,
  onClose,
}: {
  word: Word;
  lang: string;
  onClose?: () => void;
}) {
  const key = `word|${lang}|${word.lemma}|${word.reading}`;
  return (
    <div className="flex flex-col items-center gap-5 px-6 py-6 text-center">
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="self-end rounded-full p-2 text-ink-faint active:scale-95"
          aria-label="×"
        >
          <Icon name="close" />
        </button>
      )}
      <button
        type="button"
        onClick={() => speaker.say(key, word.lemma, lang)}
        className="group flex flex-col items-center gap-1"
      >
        <span className="font-display text-4xl leading-tight">{word.lemma}</span>
        {word.reading && <span className="text-lg text-ink-soft">{word.reading}</span>}
        <span className="mt-2 flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent transition-transform group-active:scale-95">
          <Icon name="play" size={18} />
        </span>
      </button>
    </div>
  );
}
