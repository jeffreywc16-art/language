'use client';

import { useState, useTransition } from 'react';
import { startCardSetup } from '@/app/actions/credit';
import { Problem } from '@/components/ui/Problem';
import { brand } from '@/lib/brand';
import { formatUsd } from '@/lib/money/math';
import { TOP_UP_MICROS } from '@/lib/stripe/decide';
import { settled } from '@/lib/result';
import PageHead from '@/components/ui/PageHead';

// The sign-up step that saves a card (Jack, 2026-10-15): nothing is charged,
// they start with free credit, and topping up later is one tap.
export default function CardStep({ freeCredit }: { freeCredit: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHead title="Add a card for top-ups" />
      <p className="text-ink-soft">
        {freeCredit
          ? `You start with ${freeCredit} of credit, and nothing is charged now. `
          : 'Nothing is charged now. '}
        When you want more, adding {formatUsd(TOP_UP_MICROS, { whole: true })} is one tap, or you
        can switch on automatic top-ups. If you never top up, {brand.name} keeps going in basic
        mode.
      </p>
      <p className="text-sm text-ink-faint">
        Your card is kept by Stripe; {brand.name} never sees the number.
      </p>
      <div className="mt-auto flex flex-col gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await settled(startCardSetup('/welcome'));
              if (r.ok) window.location.href = r.data;
              else setError(r.reason);
            })
          }
          className="flex h-12 items-center justify-center rounded-full bg-accent font-medium text-accent-ink shadow-lift disabled:opacity-50"
        >
          {pending ? 'Opening Stripe…' : 'Add a card'}
        </button>
        <Problem reason={error} />
      </div>
    </div>
  );
}
