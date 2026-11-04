'use client';

import { useState, useTransition } from 'react';
import { deleteMe } from '@/app/actions/me';
import { Problem } from '@/components/pages/Shell';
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
    <div className="rounded-2xl border border-warn/40 bg-card p-4">
      <p className="mb-2 font-medium">Delete everything?</p>
      <p className="mb-4 text-sm text-ink-soft">
        Your conversations, cards, recordings and what your partner remembers about you all go, for
        good.
        {balance && ` Your unspent credit (${balance}) is lost too.`} Coming back needs a new
        invite.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await settled(deleteMe());
              if (!r.ok) setError(r.reason);
            })
          }
          className="rounded-full bg-warn px-5 py-2 text-sm font-medium text-paper disabled:opacity-50"
        >
          {pending ? 'Deleting…' : 'Yes, delete my account'}
        </button>
        <button
          type="button"
          onClick={() => setAsking(false)}
          className="px-3 py-2 text-sm text-ink-faint"
        >
          Keep it
        </button>
      </div>
      <Problem error={error} />
    </div>
  );
}
