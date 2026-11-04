import { pageUser } from '@/lib/auth/page';
import { tierOf } from '@/lib/money/tier';
import { toppedUpLately } from '@/lib/pages/credit';
import { usageThisMonth } from '@/lib/pages/usage';
import Usage from '@/components/pages/credit/Usage';
import { cardLabel } from '@/lib/stripe/cards';
import { stripeReady } from '@/lib/stripe/client';
import CardOnFile from '@/components/pages/credit/CardOnFile';
import { BasicMark } from '@/components/ui/BasicSweep';
import Shell from '@/components/pages/Shell';
import Balance from '@/components/pages/credit/Balance';
import TopUp from '@/components/pages/credit/TopUp';

// Stripe's page sends them back to /credit?paid=1 (one-tap top-ups never leave).
export default async function CreditPage({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string | string[] }>;
}) {
  const user = await pageUser();
  const { paid } = await searchParams;
  const back = typeof paid === 'string';
  const [{ tier, config }, arrived, usage] = await Promise.all([
    tierOf(user, 'other'),
    back ? toppedUpLately(user.id) : false,
    usageThisMonth(user.id),
  ]);
  const card = user.card ? cardLabel(user.card) : null;

  return (
    <Shell title="Credit" back="/settings" right={<BasicMark />}>
      <Balance
        key={user.balanceMicros}
        initial={user.balanceMicros}
        paid={!back ? 'none' : arrived ? 'added' : 'waiting'}
      />

      <p className="mb-6 text-ink-soft">
        {user.billingExempt && !user.prefs.forceBasic
          ? 'Your talking is on the house.'
          : tier === 'premium'
            ? "You're on the full voices and your chosen friend."
            : "You're in basic mode: a simpler friend and voice, with a daily limit. Top up to get the full voices back."}
      </p>

      <TopUp card={card} />
      {stripeReady() && !user.billingExempt && (
        <div className="mt-6">
          <CardOnFile
            card={card}
            auto={!!user.prefs.autoTopUp}
            stopped={user.prefs.autoTopUpStopped}
            returnTo="/credit"
          />
        </div>
      )}

      {/* What it cost and the markup are Jack's alone, so a friend's page never holds them. */}
      <Usage
        {...usage}
        cost={user.isAdmin ? usage.cost : 0}
        markup={user.isAdmin ? config.markup : 0}
        owner={user.isAdmin}
      />

      <div className="mt-10 flex flex-col gap-3 text-sm text-ink-soft">
        <p>
          You pay for what you use. Talking usually costs a few cents a minute, and Settings shows
          the price of each choice.
        </p>
        <p>
          When your credit runs out you don&apos;t get cut off. You drop to basic mode, with cheaper
          voices and a simpler friend, up to a daily limit. Topping up brings everything back.
        </p>
      </div>
    </Shell>
  );
}
