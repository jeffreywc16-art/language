'use client';

import { useState, useTransition } from 'react';
import { setAutoTopUp, startCardSetup } from '@/app/actions/credit';
import { Problem } from '@/components/ui/Problem';
import { settled } from '@/lib/result';
import { formatUsd } from '@/lib/money/math';
import { AUTO_BELOW_MICROS, TOP_UP_MICROS } from '@/lib/stripe/decide';

// The saved card (change it on Stripe's page) and the auto top-up switch: $10
// whenever credit drops under $2. It switches itself off, and says why, if
// the card ever needs them.
export default function CardOnFile({
  card,
  auto,
  stopped,
  returnTo,
}: {
  card: string | null;
  auto: boolean;
  stopped?: string;
  returnTo: '/settings' | '/credit';
}) {
  const [on, setOn] = useState(auto);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const change = () =>
    start(async () => {
      const r = await settled(startCardSetup(returnTo));
      if (r.ok) window.location.href = r.data;
      else setError(r.reason);
    });
  const toggle = () =>
    start(async () => {
      const r = await settled(setAutoTopUp(!on));
      if (r.ok) setOn(!on);
      else setError(r.reason);
    });

  return (
    <div className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-card">
      <div className="flex items-center justify-between gap-4 px-4 py-3">
        <span>{card ?? 'No card yet'}</span>
        <button type="button" onClick={change} disabled={pending} className="text-sm text-accent">
          {card ? 'Change' : 'Add a card'}
        </button>
      </div>
      {card && (
        <label className="flex items-center justify-between gap-4 px-4 py-3">
          <span>
            Auto top-up
            <span className="block text-sm text-ink-faint">
              Add {formatUsd(TOP_UP_MICROS, { whole: true })} when your credit drops under{' '}
              {formatUsd(AUTO_BELOW_MICROS, { whole: true })}
            </span>
          </span>
          <input
            type="checkbox"
            checked={on}
            onChange={toggle}
            disabled={pending}
            className="h-5 w-5 accent-[var(--accent)]"
          />
        </label>
      )}
      {stopped && !on && <Problem reason={stopped} className="px-4 py-3" />}
      <Problem reason={error} className="px-4 py-3" />
    </div>
  );
}
