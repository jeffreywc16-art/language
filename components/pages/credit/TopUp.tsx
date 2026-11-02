'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { startCardSetup, topUp } from '@/app/actions/credit';
import { Problem } from '@/components/pages/Shell';

// One tap: $10 on the card they saved at sign-up. If the bank wants them to
// confirm, they go to Stripe's page with their card already there. With no
// card yet, the button saves one first.
export default function TopUp({ card }: { card: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  function tap() {
    setError(null);
    setAdded(false);
    start(async () => {
      if (!card) {
        const r = await startCardSetup('/credit');
        if (r.ok) window.location.href = r.value;
        else setError(r.error);
        return;
      }
      const r = await topUp(crypto.randomUUID());
      if (!r.ok) return setError(r.error);
      if (!r.value.paid) return void (window.location.href = r.value.confirmAt);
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
        className="press h-12 rounded-full bg-accent px-8 font-medium text-accent-ink shadow-lift disabled:opacity-50"
      >
        {pending ? 'One moment…' : card ? `Add $10 to ${card}` : 'Add a card'}
      </button>
      {added && <p className="text-sm text-accent">Added. Thanks!</p>}
      <Problem error={error} />
    </div>
  );
}
