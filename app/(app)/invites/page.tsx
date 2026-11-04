import { pageUser } from '@/lib/auth/page';
import { getConfig } from '@/lib/config.server';
import { invitesOf, type InviteRow } from '@/lib/invites/manage';
import { formatUsd } from '@/lib/money/math';
import { BasicMark } from '@/components/ui/BasicSweep';
import Shell from '@/components/pages/Shell';
import NewInvite from '@/components/pages/invites/NewInvite';
import OpenInvite from '@/components/pages/invites/OpenInvite';
import { shortDay } from '@/lib/day';
import SectionHead from '@/components/ui/SectionHead';

export default async function InvitesPage() {
  const user = await pageUser();
  const [rows, config] = await Promise.all([invitesOf(user.id), getConfig()]);

  return (
    <Shell title="Invite a friend" right={<BasicMark />}>
      <p className="mb-6 text-ink-soft">
        Send a friend a link to join.
        {config.inviteCreditMicros > 0 &&
          ` Each invite comes with ${formatUsd(config.inviteCreditMicros, { whole: true })} of free credit while this month's pool lasts.`}
      </p>
      <NewInvite />
      {rows.length > 0 && (
        <section>
          <SectionHead>Your invites</SectionHead>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
            {rows.map((r) => (
              <li key={r.code} className="flex items-center gap-3 px-4 py-3">
                <span className="hidden font-mono text-sm text-ink-faint sm:inline">
                  {r.code.slice(0, 6)}…
                </span>
                <span className="flex-1 text-sm">{describe(r, user.timeZone)}</span>
                {r.state === 'open' && <OpenInvite code={r.code} />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Shell>
  );
}

function describe(r: InviteRow, zone: string): string {
  const day = (d: Date) => shortDay(d, zone);
  if (r.state === 'used') return `Used by ${r.usedBy || 'someone'}, ${day(r.at)}`;
  if (r.state === 'revoked') return `Revoked ${day(r.at)}`;
  return `Open since ${day(r.at)}`;
}
