import { formatUsd, priced } from '@/lib/money/math';
import SectionHead from '@/components/ui/SectionHead';

// This month at a glance on the credit page. Friends see only what Blethery
// charged them; what it cost to run, and the markup, are for Jack alone (Jack,
// 2026-10-16: "we shouldn't show anybody that anywhere").
export default function Usage({
  turns,
  answers,
  basicTurns,
  cost,
  charged,
  markup,
  owner,
}: {
  turns: number;
  answers: number;
  basicTurns: number;
  cost: number;
  charged: number;
  markup: number;
  owner: boolean;
}) {
  const rows: [string, string][] = [
    ['Conversation turns', `${turns}${basicTurns ? ` (${basicTurns} in basic mode)` : ''}`],
    ['Card answers', String(answers)],
    ...(owner
      ? ([
          ['A friend would have paid', formatUsd(priced(cost, markup))],
          ['What it cost to run', formatUsd(cost)],
        ] as [string, string][])
      : ([['Spent', formatUsd(charged)]] as [string, string][])),
  ];
  return (
    <section className="mt-10">
      <SectionHead>This month</SectionHead>
      <dl className="divide-y divide-line rounded-2xl border border-line bg-card">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-ink-soft">{k}</dt>
            <dd className="tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
