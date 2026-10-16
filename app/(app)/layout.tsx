import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth/session';
import { tierOf } from '@/lib/money/tier';
import { StandingProvider } from '@/components/ui/Standing';
import { BasicSweep } from '@/components/ui/BasicSweep';
import Landing from '@/components/public/Landing';
import { needsCard } from '@/lib/stripe/cards';

export const dynamic = 'force-dynamic';

// Everything behind sign-in. Signed out: the landing page. Signed in but not
// onboarded: the welcome flow. Pages and actions below still check for
// themselves (lib/auth); this only decides what to show.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) return <Landing />;
  if (!user.onboardedAt || needsCard(user)) redirect('/welcome');
  const standing = await tierOf(user, 'other');
  const tier = standing.tier === 'resting' ? 'basic' : standing.tier;
  return (
    <StandingProvider
      initial={{
        tier,
        balanceMicros: user.balanceMicros,
        isAdmin: user.isAdmin,
        forced: !!user.prefs.forceBasic,
      }}
    >
      <BasicSweep />
      {children}
    </StandingProvider>
  );
}
