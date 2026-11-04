'use client';

import { useState, useTransition } from 'react';
import { letInFromWaitlist } from '@/app/actions/admin';
import { Problem } from '@/components/ui/Problem';
import type { Waiting } from '@/lib/invites/waitlist';
import { settled } from '@/lib/result';
import { shortDay } from '@/lib/day';

const day = (d: Date) => shortDay(d, 'UTC');

// Who's waiting to get in, newest try first, each with a "Let in".
export default function Waitlist({ rows }: { rows: Waiting[] }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!rows.length) return <p className="text-ink-faint">Nobody’s waiting.</p>;
  return (
    <div>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-card">
        {rows.map((r) => (
          <li key={r.email} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate">{r.name || r.email}</p>
              <p className="truncate text-sm text-ink-faint">
                {r.name ? `${r.email} · ` : ''}
                {day(r.lastAt)}
                {r.tries > 1 ? ` · tried ${r.tries} times` : ''}
              </p>
            </div>
            {r.letIn ? (
              <span className="shrink-0 text-right text-sm text-ink-soft">
                Let in, not signed in yet
              </span>
            ) : (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await settled(letInFromWaitlist(r.email));
                    setError(res.ok ? null : res.reason);
                  })
                }
                className="h-10 shrink-0 rounded-full bg-accent px-4 text-sm font-medium text-accent-ink"
              >
                Let in
              </button>
            )}
          </li>
        ))}
      </ul>
      <Problem reason={error} />
    </div>
  );
}
