'use client';

import Link from 'next/link';
import type { Resting } from '@/lib/money/math';
import { REASON } from '@/lib/result';

// Basic mode is used up for today: a calm stop, never mid-reply, with the way
// back. App-screen English is fine here (it's about the app, not the talk).
export default function RestingCard({ why, onClose }: { why: Resting; onClose: () => void }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-4 panel px-6 py-6 text-center">
      <p className="font-display text-2xl">See you tomorrow</p>
      <p className="text-ink-soft">
        {REASON.resting[why]} Adding credit brings back the full voices right away.
      </p>
      <div className="flex gap-3">
        <Link href="/credit" className="btn">
          Top up
        </Link>
        <button type="button" onClick={onClose} className="btn btn-quiet">
          Okay
        </button>
      </div>
    </div>
  );
}
