import { open } from '@/lib/auth/wrap';
import { unauthorized } from '@/lib/http';
import { peopleWithPending, remember } from '@/lib/memory/writer';

export const maxDuration = 300;

// Every ten minutes (vercel.json): fold ended conversations into each person's
// note. Vercel sends CRON_SECRET as a bearer token.
export const GET = open(async (req) => {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`)
    throw unauthorized();
  const people = await peopleWithPending();
  for (const userId of people) {
    await remember(userId).catch((e) => console.error('[memory]', userId, e));
  }
  return Response.json({ people: people.length });
});
