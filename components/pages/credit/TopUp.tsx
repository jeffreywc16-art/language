'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { startCardSetup, topUp } from '@/app/actions/credit';
import { Problem } from '@/components/pages/Shell';
import { settled } from '@/lib/result';
import { formatUsd } from '@/lib/money/math';
import { TOP_UP_MICROS } from '@/lib/stripe/decide';

// One tap: $10 on the card they saved at sign-up. If the bank wants them to
// confirm, they go to Stripe's page with their card already there. With no
// card yet, the button saves one first.
export default function TopUp({ card }: { card: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  // One key per top-up, not per tap: a tap after a dropped connection or a
  // failure sends the same key, so Stripe answers with the first charge
  // instead of making a second. A new key only once one has gone through.
  const key = useRef<string | null>(null);

  function tap() {
    setError(null);
    setAdded(false);
    start(async () => {
      if (!card) {
        const r = await settled(startCardSetup('/credit'));
        if (r.ok) window.location.href = r.data;
        else setError(r.reason);
        return;
      }
      key.current ??= crypto.randomUUID();
      const r = await settled(topUp(key.current));
      if (!r.ok) return setError(r.reason);
      key.current = null;
      if (!r.data.paid) return void (window.location.href = r.data.confirmAt);
      setAdded(true);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={tap}
        className="h-12 rounded-full bg-accent px-8 font-medium text-accent-ink shadow-lift disabled:opacity-50"
      >
        {pending
          ? 'One moment…'
          : card
            ? `Add ${formatUsd(TOP_UP_MICROS, { whole: true })} to ${card}`
            : 'Add a card'}
      </button>
      {added && <p className="text-sm text-accent">Added. Thanks!</p>}
      <Problem error={error} />
    </div>
  );
}
