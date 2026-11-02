import { open } from '@/lib/auth/wrap';
import { unauthorized } from '@/lib/http';
import { peopleWithPending, remember } from '@/lib/memory/writer';
import { rewatch, watched } from '@/lib/memory/watch';

export const maxDuration = 300;

// The hour (UTC) of the daily sweep: the hour Macro's nightly backup already
// wakes the Neon compute this database shares.
const SWEEP_HOUR = 9;

// Every ten minutes (vercel.json): fold ended conversations into each person's
// note. The database is opened only when a conversation's marker is due
// (lib/memory/due.ts), or once a day to sweep up anything a marker missed.
// Vercel sends CRON_SECRET as a bearer token.
export const GET = open(async (req) => {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`)
    throw unauthorized();
  const now = new Date();
  const markers = await watched().catch((e) => {
    console.error('[memory] markers', e);
    return null; // Can't tell, so sweep.
  });
  const due = markers?.filter((m) => m.dueAt <= now.getTime()) ?? [];
  const daily = now.getUTCHours() === SWEEP_HOUR && now.getUTCMinutes() < 10;
  if (markers && !due.length && !daily) return Response.json({ asleep: true });

  const people = await peopleWithPending();
  for (const userId of people) {
    await remember(userId).catch((e) => console.error('[memory]', userId, e));
  }
  await rewatch(due);
  return Response.json({ people: people.length });
});
