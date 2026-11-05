'use client';

import { useState } from 'react';
import type { Language } from '@/lib/languages';
import { dropCard } from '@/app/actions/cards';
import Icon from '@/components/ui/Icon';
import { speaker } from '@/components/audio/speaker';
import WantToSay from '@/components/cards/WantToSay';
import { Problem } from '@/components/ui/Problem';
import { settled } from '@/lib/result';
import PageHead from '@/components/ui/PageHead';
import SectionHead from '@/components/ui/SectionHead';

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
  // A removal that didn't land: which card, and why, said under it.
  const [failed, setFailed] = useState<{ id: string; reason: string } | null>(null);

  async function remove(id: string) {
    const at = cards.findIndex((c) => c.id === id);
    const card = cards[at];
    setFailed(null);
    setCards((cs) => cs.filter((c) => c.id !== id));
    const r = await settled(dropCard(id));
    // A removal that didn't land puts the card back where it was, and says so.
    if (!r.ok && card) {
      setCards((cs) =>
        cs.some((c) => c.id === id) ? cs : [...cs.slice(0, at), card, ...cs.slice(at)],
      );
      setFailed({ id, reason: r.reason });
    }
  }

  return (
    <div
      className="mx-auto max-w-xl px-5 pb-24"
      style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
    >
      <PageHead
        title={lang.label}
        back={{ parent: `/cards?lang=${lang.code}` }}
        aside={<span className="shrink-0 text-sm text-ink-faint">{cards.length} cards</span>}
        className="mb-6"
      />

      <WantToSay lang={lang} onAdded={() => window.location.reload()} />

      {GROUPS.map(({ key, title }) => {
        const group = cards.filter((c) => c.standing === key);
        if (!group.length) return null;
        return (
          <section key={key} className="mb-8">
            <SectionHead>
              {title} · {group.length}
            </SectionHead>
            <ul className="divide-y divide-line panel">
              {group.map((c) => (
                <li key={c.id} className="px-4 py-3">
                  <div className="flex items-center gap-3">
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
                  </div>
                  {failed?.id === c.id && <Problem reason={failed.reason} />}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
