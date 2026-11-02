'use client';

import Link from 'next/link';
import type { Resting } from '@/components/talk/types';

// Basic mode is used up for today: a calm stop, never mid-reply, with the way
// back. App-screen English is fine here (it's about the app, not the talk).
export default function RestingCard({ why, onClose }: { why: Resting; onClose: () => void }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-4 rounded-3xl bg-card px-6 py-6 text-center shadow-lift">
      <p className="font-display text-2xl">See you tomorrow</p>
      <p className="text-ink-soft">
        {why === 'your-day'
          ? 'You’ve used today’s basic mode. It comes back at midnight your time.'
          : 'Basic mode is resting for everyone today. It comes back at midnight UTC.'}{' '}
        Adding credit brings back the full voices right away.
      </p>
      <div className="flex gap-3">
        <Link
          href="/credit"
          className="press rounded-full bg-accent px-5 py-2.5 font-medium text-accent-ink"
        >
          Top up
        </Link>
        <button type="button" onClick={onClose} className="press rounded-full bg-sunk px-5 py-2.5">
          Okay
        </button>
      </div>
    </div>
  );
}
