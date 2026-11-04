'use client';

import { useState, useTransition } from 'react';
import { setForceBasic } from '@/app/actions/admin';
import { Problem } from '@/components/ui/Problem';
import { settled } from '@/lib/result';

// Jack's way to live in basic mode for a while and feel what friends feel
// when their credit runs out.
export default function ForceBasic({ on: initial }: { on: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const flip = () => {
    const next = !on;
    setOn(next);
    start(async () => {
      const r = await settled(setForceBasic(next));
      if (!r.ok) setOn(!next);
      setError(r.ok ? null : r.reason);
    });
  };

  return (
    <div>
      <label className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3">
        <span>Try basic mode</span>
        <input
          type="checkbox"
          checked={on}
          onChange={flip}
          disabled={pending}
          className="h-5 w-5 accent-[var(--accent)]"
        />
      </label>
      <Problem reason={error} />
    </div>
  );
}
