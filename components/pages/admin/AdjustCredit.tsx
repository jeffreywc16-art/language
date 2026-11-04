'use client';

import { useState, useTransition } from 'react';
import { adjustCredit } from '@/app/actions/admin';
import { MICROS } from '@/lib/money/math';
import { settled } from '@/lib/result';
import { Problem } from '@/components/ui/Problem';

// A grant or a correction in dollars (negative takes credit away). It lands
// as an 'adjust' ledger row with the note, so the history says why.
export default function AdjustCredit({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [usd, setUsd] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full bg-sunk px-3 py-1 text-xs"
      >
        Adjust
      </button>
    );

  const micros = Math.round(Number(usd) * MICROS);
  const valid = Number.isFinite(micros) && micros !== 0;

  return (
    <form
      className="flex flex-col items-end gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await settled(adjustCredit(userId, micros, note));
          if (r.ok) {
            setOpen(false);
            setUsd('');
            setNote('');
          }
          setError(r.ok ? null : r.reason);
        });
      }}
    >
      <input
        autoFocus
        inputMode="decimal"
        value={usd}
        onChange={(e) => setUsd(e.target.value)}
        placeholder="$ e.g. 5 or -2.50"
        className="w-36 rounded-lg border border-line bg-paper px-2 py-1 text-right"
      />
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Why"
        maxLength={300}
        className="w-36 rounded-lg border border-line bg-paper px-2 py-1"
      />
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="px-2 py-1 text-xs text-ink-faint"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!valid || pending}
          className="rounded-full bg-accent px-3 py-1 text-xs text-accent-ink disabled:opacity-40"
        >
          Save
        </button>
      </div>
      <Problem reason={error} className="" />
    </form>
  );
}
