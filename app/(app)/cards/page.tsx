import { pageUser } from '@/lib/auth/page';
import { languageOf } from '@/lib/languages';
import { learningOf } from '@/lib/people/learning';
import { DEFAULT_THINKING_MS } from '@/lib/ai/prefs';
import Cards from '@/components/cards/Cards';

export const dynamic = 'force-dynamic';

export default async function CardsPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const user = await pageUser();
  const codes = (await learningOf(user.id)).map((l) => l.code);
  const { lang } = await searchParams;
  const code = lang && codes.includes(lang) ? lang : codes[0];
  const thinkingMs =
    user.prefs.thinkingMs === undefined ? DEFAULT_THINKING_MS : user.prefs.thinkingMs;
  return (
    <Cards
      key={code}
      lang={languageOf(code)}
      languages={codes.map(languageOf)}
      thinkingMs={thinkingMs}
    />
  );
}
