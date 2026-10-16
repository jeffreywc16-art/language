'use client';

import { useState, useTransition } from 'react';
import { topUp } from '@/app/actions/credit';
import { Problem } from '@/components/pages/Shell';

export default function TopUp() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await topUp();
            if (r.ok) window.location.href = r.value;
            else setError(r.error);
          })
        }
        className="h-12 rounded-full bg-accent px-8 font-medium text-accent-ink shadow-lift disabled:opacity-50"
      >
        {pending ? 'Opening checkout…' : 'Add $10'}
      </button>
      <Problem error={error} />
    </div>
  );
}
