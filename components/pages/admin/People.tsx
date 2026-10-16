import { formatUsd } from '@/lib/money/math';
import type { PersonRow } from '@/lib/admin/report';
import AdjustCredit from '@/components/pages/admin/AdjustCredit';

const day = (d: Date) =>
  d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: '2-digit',
    timeZone: 'UTC',
  });

// Everyone, newest first, with this month's spend: what premium charged them,
// what that cost us, and what their basic use cost Jack.
export default function People({ rows }: { rows: PersonRow[] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-card">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="text-left text-xs text-ink-faint">
          <tr>
            <th className="px-3 py-2 font-medium">Person</th>
            <th className="px-3 py-2 text-right font-medium">Balance</th>
            <th className="px-3 py-2 text-right font-medium">Charged / cost</th>
            <th className="px-3 py-2 text-right font-medium">Basic cost</th>
            <th className="px-3 py-2 font-medium">Invited by</th>
            <th className="px-3 py-2 font-medium">Joined</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr
              key={p.id}
              className={`border-t border-line align-top ${p.deleted ? 'text-ink-faint' : ''}`}
            >
              <td className="px-3 py-2">
                <div>{p.deleted ? 'Deleted account' : p.name || '(no name)'}</div>
                {!p.deleted && <div className="text-xs text-ink-faint">{p.email}</div>}
                {p.exempt && <div className="text-xs text-accent">on the house</div>}
              </td>
              <td
                className={`px-3 py-2 text-right font-mono ${p.balanceMicros < 0 ? 'text-warn' : ''}`}
              >
                {formatUsd(p.balanceMicros)}
              </td>
              <td className="px-3 py-2 text-right font-mono">
                {formatUsd(p.premiumCharged)} / {formatUsd(p.premiumCost)}
              </td>
              <td className="px-3 py-2 text-right font-mono">{formatUsd(p.basicCost)}</td>
              <td className="px-3 py-2">
                {p.invitedBy || <span className="text-ink-faint">none</span>}
              </td>
              <td className="px-3 py-2 whitespace-nowrap">{day(p.joined)}</td>
              <td className="px-3 py-2 text-right">
                {!p.deleted && <AdjustCredit userId={p.id} />}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
