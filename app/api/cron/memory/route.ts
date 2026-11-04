import { open } from '@/lib/auth/wrap';
import { unauthorized } from '@/lib/http';
import { sameSecret } from '@/lib/auth/signed';
import { peopleWithPending, remember } from '@/lib/memory/writer';
import { rewatch, watched } from '@/lib/memory/watch';
import { utcClock } from '@/lib/day';

export const maxDuration = 300;

// The hour (UTC) of the daily sweep: 3 or 4 am in the US, when nobody is talking.
const SWEEP_HOUR = 9;

// Every ten minutes (vercel.json): fold ended conversations into each person's
// note. The database is opened only when a conversation's marker is due
// (lib/memory/due.ts), or once a day to sweep up anything a marker missed.
// Vercel sends CRON_SECRET as a bearer token.
export const GET = open(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!sameSecret(req.headers.get('authorization'), secret && `Bearer ${secret}`))
    throw unauthorized();
  const now = new Date();
  const markers = await watched().catch((e) => {
    console.error('[memory] markers', e);
    return null; // Can't tell, so sweep.
  });
  const due = markers?.filter((m) => m.dueAt <= now.getTime()) ?? [];
  const [hour, minute] = utcClock(now);
  const daily = hour === SWEEP_HOUR && minute < 10;
  if (markers && !due.length && !daily) return Response.json({ asleep: true });

  const people = await peopleWithPending();
  for (const userId of people) {
    await remember(userId).catch((e) => console.error('[memory]', userId, e));
  }
  await rewatch(due);
  return Response.json({ people: people.length });
});
