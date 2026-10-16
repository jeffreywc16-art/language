import { desc } from 'drizzle-orm';
import { db } from '@/lib/db';
import { clips } from '@/lib/db/schema';
import { pageUser } from '@/lib/auth/page';
import { getConfig } from '@/lib/config.server';
import { TRANSCRIBERS } from '@/lib/ai/catalog';
import Shell from '@/components/pages/Shell';
import Clips from '@/components/pages/bakeoff/Clips';
import Voices from '@/components/pages/bakeoff/Voices';

// Echo's bake-off: models chosen on Jack's own voice, not on benchmarks.
export default async function BakeoffPage() {
  await pageUser({ admin: true });
  const [rows, config] = await Promise.all([
    db.select().from(clips).orderBy(desc(clips.at)),
    getConfig(),
  ]);
  return (
    <Shell title="Bake-off" back="/admin">
      <Clips
        initial={rows.map((c) => ({
          id: c.id,
          seconds: c.seconds,
          at: c.at.toISOString(),
          results: c.results,
        }))}
        transcribers={TRANSCRIBERS.map((t) => ({ id: t.id, label: t.label }))}
        current={config.defaultTranscriber}
      />
      <Voices />
    </Shell>
  );
}
