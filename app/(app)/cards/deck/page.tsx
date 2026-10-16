import { pageUser } from '@/lib/auth/page';
import { languageOf } from '@/lib/languages';
import { learningOf } from '@/lib/people/learning';
import { deck, standing } from '@/lib/cards/deck';
import Deck from '@/components/cards/Deck';

export const dynamic = 'force-dynamic';

// Every card in one language (Jack: "be able to look at all your cards later").
export default async function DeckPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const user = await pageUser();
  const codes = (await learningOf(user.id)).map((l) => l.code);
  const { lang } = await searchParams;
  const code = lang && codes.includes(lang) ? lang : codes[0];
  const cards = (await deck(user.id, code)).map((c) => ({
    id: c.id,
    phrase: c.phrase,
    sounds: c.sounds,
    cue: c.cue,
    standing: standing(c),
  }));
  return <Deck lang={languageOf(code)} cards={cards} />;
}
