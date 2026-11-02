'use server';

import { after } from 'next/server';
import { action } from '@/lib/auth/wrap';
import { badRequest } from '@/lib/http';
import { isLanguage } from '@/lib/languages';
import { learningOf } from '@/lib/people/learning';
import { RESUME_MS, resumable, startConversation } from '@/lib/talk/conversations';
import { remember } from '@/lib/memory/writer';
import { watch } from '@/lib/memory/watch';

/** Starts a conversation; the one before it has ended, so it is folded into their memory. */
export const newConversation = action(async (user, language: string) => {
  const learning = await learningOf(user.id);
  if (!isLanguage(language) || !learning.some((l) => l.code === language))
    throw badRequest('Not one of your languages');
  const previous = await resumable(
    user.id,
    learning.map((l) => l.code),
  );
  const c = await startConversation(user.id, language);
  // A warm one ended just now by starting this; cold ones are the cron's.
  if (previous?.warm) after(() => remember(user.id, { include: previous.conversation.id }));
  after(() =>
    watch(c.id, Date.now() + RESUME_MS).catch((e) => console.error('[memory] watch', c.id, e)),
  );
  return { id: c.id, language: c.language };
});
