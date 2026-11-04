'use client';

import { Problem } from '@/components/ui/Problem';

// Asking first, in place (one-way-kit): for something that can't be undone,
// a card that says plainly what goes, the one button that does it, and a way
// to keep it. Never the browser's own confirm box.
export default function Confirm({
  title,
  children,
  yes,
  doing,
  pending,
  reason,
  onYes,
  onNo,
}: {
  title: string;
  children: React.ReactNode;
  /** The button's words ("Yes, delete my account"). */
  yes: string;
  /** Its words while it works ("Deleting…"). */
  doing: string;
  pending: boolean;
  reason: string | null;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="rounded-2xl border border-warn/40 bg-card p-4">
      <p className="mb-2 font-medium">{title}</p>
      <p className="mb-4 text-sm text-ink-soft">{children}</p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={onYes}
          className="rounded-full bg-warn px-5 py-2 text-sm font-medium text-paper disabled:opacity-50"
        >
          {pending ? doing : yes}
        </button>
        <button type="button" onClick={onNo} className="px-3 py-2 text-sm text-ink-faint">
          Keep it
        </button>
      </div>
      <Problem reason={reason} />
    </div>
  );
}
