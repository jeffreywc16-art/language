import { formatUsd } from '@/lib/money/math';
import type { ProviderMonth } from '@/lib/admin/report';

// Cost by provider by month, with how much of it came from the price table
// rather than the provider's own figure (lib/ai/prices.ts), to check against
// each provider's bill.
export default function Providers({ rows }: { rows: ProviderMonth[] }) {
  if (!rows.length) return <p className="text-sm text-ink-faint">No calls yet.</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-card">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-ink-faint">
          <tr>
            <th className="px-3 py-2 font-medium">Month</th>
            <th className="px-3 py-2 font-medium">Provider</th>
            <th className="px-3 py-2 text-right font-medium">Calls</th>
            <th className="px-3 py-2 text-right font-medium">Cost</th>
            <th className="px-3 py-2 text-right font-medium">Estimated</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.month}|${r.provider}`} className="border-t border-line">
              <td className="px-3 py-2 font-mono text-ink-faint">{r.month}</td>
              <td className="px-3 py-2">{r.provider}</td>
              <td className="px-3 py-2 text-right font-mono">{r.calls}</td>
              <td className="px-3 py-2 text-right font-mono">{formatUsd(r.costMicros)}</td>
              <td className="px-3 py-2 text-right font-mono text-ink-faint">
                {r.estimatedMicros ? formatUsd(r.estimatedMicros) : 'none'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
