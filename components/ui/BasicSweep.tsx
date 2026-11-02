'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useStanding } from '@/components/ui/Standing';

// Basic mode announces itself with one wash of colour across the whole screen
// (Jack: "a cool kind of animation that's simple but kind of sweeps through the
// whole screen"), then leaves a small "basic" mark that taps through to the
// credit page. It plays once a day per device (localStorage), and again
// whenever the tier changes mid-session. Reduced motion skips the wash.
// When credit has actually run out (not the owner trying basic mode), a card
// follows the wash with the choice: top up, or keep going in basic (Jack,
// 2026-10-16).

const SEEN = 'blethery-basic-swept';
const today = () => new Date().toDateString();

function seenToday(): boolean {
  try {
    return localStorage.getItem(SEEN) === today();
  } catch {
    return false;
  }
}
function markSeen() {
  try {
    localStorage.setItem(SEEN, today());
  } catch {}
}

export function BasicSweep() {
  const { tier, forced } = useStanding();
  const [sweeping, setSweeping] = useState(false);
  const [telling, setTelling] = useState(false);
  const was = useRef(tier);

  useEffect(() => {
    const changed = was.current !== tier;
    was.current = tier;
    if (tier !== 'basic') return;
    if (!changed && seenToday()) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Start on the next frame, so the wash begins after the screen has painted.
    // It counts as seen only once it actually starts (a cancelled run doesn't).
    const raf = requestAnimationFrame(() => {
      markSeen();
      if (!still) setSweeping(true);
      else if (!forced) setTelling(true);
    });
    const t = still
      ? undefined
      : setTimeout(() => {
          setSweeping(false);
          if (!forced) setTelling(true);
        }, 1900);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [tier, forced]);

  return (
    <>
      {sweeping && (
        <div aria-hidden className="basic-sweep pointer-events-none fixed inset-0 z-50">
          <div className="basic-sweep-wash" />
        </div>
      )}
      {telling && tier === 'basic' && <OutOfCredit onClose={() => setTelling(false)} />}
    </>
  );
}

/** How long the dialog takes to leave (globals.css .modal); it unmounts after. */
const MODAL_OUT_MS = 150;

/** Credit has run out: top up, or carry on in basic mode. */
function OutOfCredit({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const close = () => ref.current?.close();
  return (
    <dialog
      ref={ref}
      onClose={() => setTimeout(onClose, MODAL_OUT_MS)}
      aria-labelledby="out-of-credit"
      className="modal m-auto w-[calc(100%-32px)] max-w-sm rounded-3xl border border-line bg-card p-6 text-ink shadow-lift"
    >
      <h2 id="out-of-credit" className="text-xl font-semibold">
        Your credit has run out
      </h2>
      <p className="mt-2 text-ink-soft">
        You can keep talking for free in basic mode, with simpler voices and a daily limit. Top up
        to get the full voices back.
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <Link
          href="/credit"
          onClick={close}
          className="press flex h-12 items-center justify-center rounded-full bg-accent font-medium text-accent-ink"
        >
          Top up
        </Link>
        <button
          type="button"
          onClick={close}
          className="press h-12 rounded-full border border-line font-medium"
        >
          Keep going in basic
        </button>
      </div>
    </dialog>
  );
}

/** The small mark that stays in headers while in basic mode. */
export function BasicMark() {
  const { tier } = useStanding();
  if (tier !== 'basic') return null;
  return (
    <Link
      href="/credit"
      className="press basic-mark rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide"
      aria-label="Basic mode: top up for the full voices"
    >
      basic
    </Link>
  );
}
