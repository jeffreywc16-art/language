import { pageUser } from '@/lib/auth/page';
import { getConfig } from '@/lib/config.server';
import { invitesOf, type InviteRow } from '@/lib/invites/manage';
import { formatUsd } from '@/lib/money/math';
import { BasicMark } from '@/components/ui/BasicSweep';
import Shell from '@/components/pages/Shell';
import NewInvite from '@/components/pages/invites/NewInvite';
import OpenInvite from '@/components/pages/invites/OpenInvite';

export default async function InvitesPage() {
  const user = await pageUser();
  const [rows, config] = await Promise.all([invitesOf(user.id), getConfig()]);

  return (
    <Shell title="Invite a friend" back="/settings" right={<BasicMark />}>
      <p className="mb-6 text-ink-soft">
        Send a friend a link to join.
        {config.inviteCreditMicros > 0 &&
          ` Each invite comes with ${formatUsd(config.inviteCreditMicros)} of free credit while this month's pool lasts.`}
      </p>
      <NewInvite />
      {rows.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink-faint">Your invites</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
            {rows.map((r) => (
              <li key={r.code} className="flex items-center gap-3 px-4 py-3">
                <span className="hidden font-mono text-sm text-ink-faint sm:inline">
                  {r.code.slice(0, 6)}…
                </span>
                <span className="flex-1 text-sm">{describe(r)}</span>
                {r.state === 'open' && <OpenInvite code={r.code} />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Shell>
  );
}

const day = (d: Date) =>
  d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function describe(r: InviteRow): string {
  if (r.state === 'used') return `Used by ${r.usedBy || 'someone'}, ${day(r.at)}`;
  if (r.state === 'revoked') return `Revoked ${day(r.at)}`;
  return `Open since ${day(r.at)}`;
}
