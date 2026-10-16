import { pageUser } from '@/lib/auth/page';
import { tierOf } from '@/lib/money/tier';
import { toppedUp } from '@/lib/pages/credit';
import { BasicMark } from '@/components/ui/BasicSweep';
import Shell from '@/components/pages/Shell';
import Balance from '@/components/pages/credit/Balance';
import TopUp from '@/components/pages/credit/TopUp';

// Stripe sends them back to /credit?paid=<session id>.
export default async function CreditPage({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string | string[] }>;
}) {
  const user = await pageUser();
  const { paid } = await searchParams;
  const session = typeof paid === 'string' ? paid : null;
  const [{ tier, config }, arrived] = await Promise.all([
    tierOf(user, 'other'),
    session ? toppedUp(user.id, session) : false,
  ]);

  return (
    <Shell title="Credit" back="/settings" right={<BasicMark />}>
      <Balance
        initial={user.balanceMicros}
        paid={!session ? 'none' : arrived ? 'added' : 'waiting'}
      />

      <p className="mb-6 text-ink-soft">
        {user.billingExempt && !user.prefs.forceBasic
          ? 'Your talking is on the house.'
          : tier === 'premium'
            ? "You're on the full voices and your chosen friend."
            : "You're in basic mode: a simpler friend and voice, with a daily limit. Top up to get the full voices back."}
      </p>

      <TopUp />

      <div className="mt-10 flex flex-col gap-3 text-sm text-ink-soft">
        <p>
          You pay for what you use: what the AI costs, times {config.markup}. Talking usually costs
          a few cents a minute, and Settings shows each choice&apos;s price.
        </p>
        <p>
          When your credit runs out you don&apos;t get cut off. You drop to basic mode, with cheaper
          voices and a simpler friend, up to a daily limit. Topping up brings everything back.
        </p>
      </div>
    </Shell>
  );
}
