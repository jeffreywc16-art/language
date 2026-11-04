'use client';

import { useEffect, useState } from 'react';
import { balanceNow } from '@/app/actions/credit';
import { formatUsd } from '@/lib/money/math';
import { settled } from '@/lib/result';

// The balance, and after Stripe sends them back, a short wait for the webhook
// to land: poll until it rises above what the page loaded with.

const EVERY_MS = 1500;
const GIVE_UP_MS = 30_000;

type Wait = 'none' | 'waiting' | 'added' | 'slow';

export default function Balance({
  initial,
  paid,
}: {
  initial: number;
  paid: 'none' | 'waiting' | 'added';
}) {
  const [micros, setMicros] = useState(initial);
  const [wait, setWait] = useState<Wait>(paid);

  useEffect(() => {
    if (paid !== 'waiting') return;
    const started = Date.now();
    const timer = setInterval(async () => {
      const r = await settled(balanceNow());
      if (r.ok && r.data > initial) {
        clearInterval(timer);
        setMicros(r.data);
        setWait('added');
      } else if (Date.now() - started > GIVE_UP_MS) {
        clearInterval(timer);
        setWait('slow');
      }
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [paid, initial]);

  return (
    <div className="mb-8 rounded-2xl border border-line bg-card p-5">
      <p className="text-sm text-ink-faint">Your credit</p>
      <p className={`font-display text-5xl ${micros < 0 ? 'text-warn' : ''}`}>
        {formatUsd(micros)}
      </p>
      {wait === 'waiting' && <p className="mt-3 text-sm text-ink-soft dots">Adding your top-up</p>}
      {wait === 'added' && <p className="mt-3 text-sm text-accent">Added. Thanks!</p>}
      {wait === 'slow' && (
        <p className="mt-3 text-sm text-ink-soft">
          Your payment is still being processed. It will show up here shortly.
        </p>
      )}
    </div>
  );
}
