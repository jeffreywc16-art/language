import { currentUser } from '@/lib/auth/session';
import { languageOf } from '@/lib/languages';
import { learningOf } from '@/lib/people/learning';
import { resumable, turnsOf } from '@/lib/talk/conversations';
import Talk from '@/components/talk/Talk';
import type { Line } from '@/components/talk/types';
import { feelingOf } from '@/lib/talk/feelings';

export const dynamic = 'force-dynamic';

// The conversation: picks up the last one if it was warm, in one of their languages.
export default async function Home() {
  // Signed out, the layout shows the landing page in place of this one.
  const user = await currentUser();
  if (!user) return null;
  const learning = await learningOf(user.id);
  const codes = learning.map((l) => l.code);
  const last = await resumable(user.id, codes);
  const turns = last?.warm ? await turnsOf(last.conversation.id) : [];
  const initial = last?.warm
    ? {
        conversation: { id: last.conversation.id, language: last.conversation.language },
        lines: turns.map((t): Line => ({
          key: t.id,
          role: t.role === 'partner' ? 'partner' : 'user',
          text: t.text,
          segments: t.segments,
          recast: t.recast,
          recastSegments: t.recastSegments,
          marks: t.marks,
          feeling: feelingOf(t.feeling),
        })),
      }
    : null;
  return (
    <Talk
      languages={codes.map(languageOf)}
      initial={initial}
      lastLanguage={last?.conversation.language ?? codes[0]}
    />
  );
}
