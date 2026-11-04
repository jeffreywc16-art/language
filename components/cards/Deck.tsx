'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Language } from '@/lib/languages';
import { dropCard } from '@/app/actions/cards';
import Icon from '@/components/ui/Icon';
import { speaker } from '@/components/audio/speaker';
import WantToSay from '@/components/cards/WantToSay';
import { settled } from '@/lib/result';

type Card = {
  id: string;
  phrase: string;
  sounds: string;
  cue: string;
  standing: 'new' | 'learning' | 'solid';
};

const GROUPS: { key: Card['standing']; title: string }[] = [
  { key: 'learning', title: 'Learning' },
  { key: 'new', title: 'Coming up' },
  { key: 'solid', title: 'Solid' },
];

// The whole deck, grouped by how well it's held. Tap a card to hear it;
// remove the ones you don't want (they never come up again).
export default function Deck({ lang, cards: initial }: { lang: Language; cards: Card[] }) {
  const [cards, setCards] = useState(initial);

  async function remove(id: string) {
    const at = cards.findIndex((c) => c.id === id);
    const card = cards[at];
    setCards((cs) => cs.filter((c) => c.id !== id));
    // A removal that didn't land puts the card back where it was.
    if (!(await settled(dropCard(id))).ok && card)
      setCards((cs) =>
        cs.some((c) => c.id === id) ? cs : [...cs.slice(0, at), card, ...cs.slice(at)],
      );
  }

  return (
    <div
      className="mx-auto max-w-xl px-5 pb-24"
      style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
    >
      <header className="mb-6 flex items-center gap-3">
        <Link
          href={`/cards?lang=${lang.code}`}
          className="rounded-full p-2 text-ink-faint"
          aria-label="Back"
        >
          <Icon name="back" />
        </Link>
        <h1 className="font-display text-3xl">{lang.label}</h1>
        <span className="ml-auto text-sm text-ink-faint">{cards.length} cards</span>
      </header>

      <WantToSay lang={lang} onAdded={() => window.location.reload()} />

      {GROUPS.map(({ key, title }) => {
        const group = cards.filter((c) => c.standing === key);
        if (!group.length) return null;
        return (
          <section key={key} className="mb-8">
            <h2 className="mb-2 text-sm font-semibold text-ink-faint">
              {title} · {group.length}
            </h2>
            <ul className="divide-y divide-line rounded-2xl border border-line bg-card">
              {group.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => speaker.say(`deck|${c.id}`, c.phrase, lang.code)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="font-display text-xl">{c.phrase}</p>
                    <p className="text-sm text-ink-faint">
                      {c.cue}
                      {c.sounds && <span className="text-ink-soft"> · {c.sounds}</span>}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(c.id)}
                    className="rounded-full p-2 text-ink-faint active:scale-95"
                    aria-label="Remove"
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
