'use client';

import { useState, useTransition } from 'react';
import { cancelInvite } from '@/app/actions/credit';
import { settled } from '@/lib/result';
import { Problem } from '@/components/ui/Problem';

// An unused link can be copied again (it may have been made and forgotten)
// or revoked.
export default function OpenInvite({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const copy = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/i/${code}`);
    setCopied(true);
  };

  return (
    <div className="flex shrink-0 flex-col items-end">
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => void copy()}
          className="rounded-full bg-sunk px-3 py-1 text-xs"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await settled(cancelInvite(code));
              setError(r.ok ? null : r.reason);
            })
          }
          className="rounded-full bg-sunk px-3 py-1 text-xs disabled:opacity-50"
        >
          {pending ? 'Revoking…' : 'Revoke'}
        </button>
      </div>
      <Problem reason={error} className="mt-1 max-w-56 text-right" />
    </div>
  );
}
