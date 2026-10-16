'use client';

import Link from 'next/link';
import type { Language } from '@/lib/languages';
import Icon from '@/components/ui/Icon';
import { BasicMark } from '@/components/ui/BasicSweep';

// The language switch (their languages, in their own scripts), a new
// conversation, cards and settings. Icons only, so nothing here is in the home
// language.
export default function TalkHeader({
  languages,
  current,
  hasConversation,
  onPick,
  onNew,
}: {
  languages: Language[];
  current: string;
  hasConversation: boolean;
  onPick: (code: string) => void;
  onNew: () => void;
}) {
  return (
    <header
      className="sticky top-0 z-20 flex items-center gap-2 bg-paper/90 px-4 pb-2 backdrop-blur"
      style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
    >
      <div className="flex min-w-0 gap-1 overflow-x-auto rounded-full bg-sunk p-1">
        {languages.map((l) => (
          <button
            key={l.code}
            type="button"
            onClick={() => onPick(l.code)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm transition-colors ${
              current === l.code ? 'bg-card text-ink shadow-sm' : 'text-ink-faint'
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1 text-ink-faint">
        <BasicMark />
        {hasConversation && (
          <button
            type="button"
            onClick={onNew}
            className="rounded-full p-2 active:scale-95"
            aria-label="+"
          >
            <Icon name="plus" />
          </button>
        )}
        <Link href={`/cards?lang=${current}`} className="rounded-full p-2" aria-label="cards">
          <Icon name="cards" />
        </Link>
        <Link href="/settings" className="rounded-full p-2" aria-label="settings">
          <Icon name="gear" />
        </Link>
      </div>
    </header>
  );
}
