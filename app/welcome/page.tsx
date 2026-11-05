import { notFound, redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth/session';
import Welcome from '@/components/pages/welcome/Welcome';
import Done from '@/components/pages/welcome/Done';
import CardStep from '@/components/pages/welcome/CardStep';
import { needsCard } from '@/lib/stripe/cards';
import { formatUsd } from '@/lib/money/math';

export const dynamic = 'force-dynamic';

// Onboarding, outside the signed-in group (whose layout sends anyone not yet
// onboarded here). finishOnboarding revalidates the whole app, which renders
// this page again for someone now onboarded; for a few minutes that render is
// the install screen rather than a redirect, so saving doesn't skip it.
const DONE_GRACE_MS = 15 * 60_000;
const justOnboarded = (at: Date) => Date.now() - at.getTime() < DONE_GRACE_MS;

export default async function WelcomePage() {
  const user = await currentUser();
  if (!user) notFound();
  if (user.onboardedAt && needsCard(user))
    return (
      <Frame>
        <CardStep freeCredit={user.balanceMicros > 0 ? formatUsd(user.balanceMicros) : null} />
      </Frame>
    );
  if (user.onboardedAt) {
    if (!justOnboarded(user.onboardedAt)) redirect('/');
    return (
      <Frame>
        <Done />
      </Frame>
    );
  }
  return (
    <Frame>
      <Welcome
        firstName={user.callName || user.name.split(' ')[0] || ''}
        home={user.homeLanguage}
      />
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      {children}
    </main>
  );
}
