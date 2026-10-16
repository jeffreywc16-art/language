import { formatUsd } from '@/lib/money/math';
import type { MonthTotals } from '@/lib/admin/report';

// This month's money at a glance. Margin is what premium charges earned over
// what premium cost; basic and admin use are Jack's to pay, shown beside it.
export default function Totals({
  t,
  granted,
  budget,
}: {
  t: MonthTotals;
  granted: number;
  budget: number;
}) {
  const tiles: [string, number, string?][] = [
    ['Top-ups', t.topUps, t.refunds ? `${formatUsd(t.refunds)} refunded` : undefined],
    ['Charged', t.charges],
    ['Premium cost', t.cost.premium],
    ['Your margin', t.margin],
    ['Basic cost', t.cost.basic, 'you pay this'],
    ['Admin tools', t.cost.admin],
  ];
  const pct = budget > 0 ? Math.min(100, (granted / budget) * 100) : 100;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {tiles.map(([label, micros, note]) => (
          <div key={label} className="rounded-xl border border-line bg-card p-3">
            <p className="text-xs text-ink-faint">{label}</p>
            <p className={`font-display text-2xl ${micros < 0 ? 'text-warn' : ''}`}>
              {formatUsd(micros)}
            </p>
            {note && <p className="text-xs text-ink-faint">{note}</p>}
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-line bg-card p-3">
        <p className="mb-2 text-sm">
          Free credit granted: {formatUsd(granted)} of {formatUsd(budget)}
        </p>
        <div className="h-2 overflow-hidden rounded-full bg-sunk">
          <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}
