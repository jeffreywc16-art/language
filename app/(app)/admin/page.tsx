import Link from 'next/link';
import { pageUser } from '@/lib/auth/page';
import { getConfig } from '@/lib/config.server';
import { PARTNERS, TRANSCRIBERS } from '@/lib/ai/catalog';
import { grantedThisMonth } from '@/lib/invites/join';
import { costByProvider, monthTotals, people } from '@/lib/admin/report';
import { BasicMark } from '@/components/ui/BasicSweep';
import Shell, { Section } from '@/components/pages/Shell';
import Totals from '@/components/pages/admin/Totals';
import People from '@/components/pages/admin/People';
import Providers from '@/components/pages/admin/Providers';
import ConfigForm from '@/components/pages/admin/ConfigForm';
import ForceBasic from '@/components/pages/admin/ForceBasic';
import Waitlist from '@/components/pages/admin/Waitlist';
import { waiting } from '@/lib/invites/waitlist';

export default async function AdminPage() {
  const user = await pageUser({ admin: true });
  const [config, rows, totals, granted, providers, waitlist] = await Promise.all([
    getConfig(),
    people(),
    monthTotals(),
    grantedThisMonth(),
    costByProvider(),
    waiting(),
  ]);

  return (
    <Shell title="Admin" back="/settings" right={<BasicMark />}>
      <Section
        title="Basic mode"
        note="Live in basic mode for a while, the way friends do when their credit runs out."
      >
        <ForceBasic on={!!user.prefs.forceBasic} />
      </Section>
      <Section
        title="Waitlist"
        note="People who tried to sign in without an invite. Letting someone in gives them the waitlist's starter credit (in Settings below), not a friend's invite; tell them to sign in again with the same Google account."
      >
        <Waitlist rows={waitlist} />
      </Section>
      <Section title="This month">
        <Totals t={totals} granted={granted} budget={config.freeBudgetMicros} />
      </Section>
      <Section
        title="People"
        note="Charged and cost are premium use this month; basic cost is what you paid for their basic mode."
      >
        <People rows={rows} />
      </Section>
      <Section title="Cost by provider">
        <Providers rows={providers} />
      </Section>
      <Section title="Settings">
        <ConfigForm
          config={config}
          transcribers={TRANSCRIBERS.map(({ id, label }) => ({ id, label }))}
          partners={PARTNERS.map(({ id, label }) => ({ id, label }))}
        />
      </Section>
      <Section title="You">
        <Link
          href="/bakeoff"
          className="mt-4 inline-block text-accent underline underline-offset-4"
        >
          Open the bake-off
        </Link>
      </Section>
    </Shell>
  );
}
