import 'server-only';
import { and, eq, isNull, lt, or } from 'drizzle-orm';
import { db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { stripeReady } from '@/lib/stripe/client';
import { chargeSaved } from '@/lib/stripe/charge';

// Auto top-up (Jack, 2026-10-15): when someone who turned it on drops under
// the threshold, $10 goes on their saved card. One try per window per person,
// claimed in the database first, and the window is the Stripe idempotency key,
// so overlapping calls can never stack charges. A card that needs the payer
// (declined, or the bank wants a confirmation) switches auto top-up off and
// says why in Settings; they top up by hand from there.

export const AUTO_BELOW_MICROS = 2_000_000;
const WINDOW_MS = 10 * 60_000;

export async function autoTopUpIfLow(userId: string): Promise<void> {
  if (!stripeReady()) return;
  const now = new Date();
  const [claimed] = await db
    .update(users)
    .set({ autoTopUpAt: now })
    .where(
      and(
        eq(users.id, userId),
        lt(users.balanceMicros, AUTO_BELOW_MICROS),
        or(isNull(users.autoTopUpAt), lt(users.autoTopUpAt, new Date(now.getTime() - WINDOW_MS))),
      ),
    )
    .returning();
  if (!claimed?.card || !claimed.prefs.autoTopUp) return;
  const window = Math.floor(now.getTime() / WINDOW_MS);
  const result = await chargeSaved(claimed, 'auto', `auto-${userId}-${window}`).catch(
    () => 'needs-confirmation' as const,
  );
  if (result === 'needs-confirmation')
    await db
      .update(users)
      .set({
        prefs: {
          ...claimed.prefs,
          autoTopUp: false,
          autoTopUpStopped:
            'Your card needed attention, so auto top-up is off. Top up by hand to carry on.',
        },
      })
      .where(eq(users.id, userId));
}
