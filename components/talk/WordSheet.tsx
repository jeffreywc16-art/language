'use client';

import { useEffect, useState } from 'react';
import type { Word } from '@/lib/db/schema';
import Icon from '@/components/ui/Icon';
import { speaker } from '@/components/audio/speaker';

// A tapped word: the word, its reading, and the word said aloud. Never a
// translation (Echo's rule); pictures were dropped (Jack never used them).

/** How long the sheet takes to leave (globals.css .sheet); it unmounts after. */
const SHEET_OUT_MS = 180;

/** Phone: the word in a sheet that slides up, and down again on close. */
export function WordSheetPhone({
  word,
  lang,
  onClose,
}: {
  word: Word | null;
  lang: string;
  onClose: () => void;
}) {
  // The last word stays mounted through the exit, so the sheet has something
  // to slide away with.
  const [held, setHeld] = useState(word);
  if (word && word !== held) setHeld(word);
  useEffect(() => {
    if (word) return;
    const t = setTimeout(() => setHeld(null), SHEET_OUT_MS);
    return () => clearTimeout(t);
  }, [word]);
  const shown = word ?? held;
  if (!shown) return null;
  const open = !!word;
  return (
    <div className="fixed inset-0 z-30 md:hidden" onClick={onClose}>
      <div className="sheet-dim absolute inset-0 bg-black/20" data-open={open} />
      <div
        className="sheet absolute inset-x-0 bottom-0 rounded-t-3xl bg-card pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-lift"
        data-open={open}
        onClick={(e) => e.stopPropagation()}
      >
        <WordSheet word={shown} lang={lang} onClose={onClose} />
      </div>
    </div>
  );
}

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
          className="press self-end rounded-full p-2 text-ink-faint"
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
        <span className="mt-2 flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent transition-transform duration-[160ms] ease-strong group-active:scale-[0.97]">
          <Icon name="play" size={18} />
        </span>
      </button>
    </div>
  );
}
