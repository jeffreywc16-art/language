import 'server-only';
import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { settings } from '@/lib/db/schema';
import { mergeConfig, type Config } from '@/lib/config';

/** Read once per request. */
export const getConfig = cache(async (): Promise<Config> => {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1));
  return mergeConfig(row?.config);
});

export async function saveConfig(patch: Partial<Config>) {
  const current = await getConfig();
  const next = mergeConfig({ ...current, ...patch });
  await db
    .insert(settings)
    .values({ id: 1, config: next })
    .onConflictDoUpdate({ target: settings.id, set: { config: next } });
}
