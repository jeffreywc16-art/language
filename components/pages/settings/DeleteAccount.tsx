'use client';

import { useState, useTransition } from 'react';
import { deleteMe } from '@/app/actions/me';
import Confirm from '@/components/ui/Confirm';
import { settled } from '@/lib/result';

// Two steps, because it can't be undone, and the second one says plainly what
// goes, including any credit they haven't spent (docs/design.md).

export default function DeleteAccount({ balance }: { balance: string | null }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!asking)
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="text-warn underline underline-offset-4"
      >
        Delete my account
      </button>
    );

  return (
    <Confirm
      title="Delete everything?"
      yes="Yes, delete my account"
      doing="Deleting…"
      pending={pending}
      reason={error}
      onYes={() =>
        start(async () => {
          const r = await settled(deleteMe());
          if (!r.ok) setError(r.reason);
        })
      }
      onNo={() => setAsking(false)}
    >
      Your conversations, cards, recordings and what your partner remembers about you all go, for
      good.
      {balance && ` Your unspent credit (${balance}) is lost too.`} Coming back needs a new invite.
    </Confirm>
  );
}
