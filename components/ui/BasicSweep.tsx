'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useStanding } from '@/components/ui/Standing';

// Basic mode announces itself with one wash of colour across the whole screen
// (Jack: "a cool kind of animation that's simple but kind of sweeps through the
// whole screen"), then leaves a small "basic" mark that taps through to the
// credit page. It plays once a day per device (localStorage), and again
// whenever the tier changes mid-session. Reduced motion skips the wash.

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
  const { tier } = useStanding();
  const [sweeping, setSweeping] = useState(false);
  const was = useRef(tier);

  useEffect(() => {
    const changed = was.current !== tier;
    was.current = tier;
    if (tier !== 'basic') return;
    if (!changed && seenToday()) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return markSeen();
    // Start on the next frame, so the wash begins after the screen has painted.
    // It counts as seen only once it actually starts (a cancelled run doesn't).
    const raf = requestAnimationFrame(() => {
      markSeen();
      setSweeping(true);
    });
    const t = setTimeout(() => setSweeping(false), 1900);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [tier]);

  if (!sweeping) return null;
  return <div aria-hidden className="basic-sweep pointer-events-none fixed inset-0 z-50" />;
}

/** The small mark that stays in headers while in basic mode. */
export function BasicMark() {
  const { tier } = useStanding();
  if (tier !== 'basic') return null;
  return (
    <Link
      href="/credit"
      className="basic-mark rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide"
      aria-label="Basic mode: top up for the full voices"
    >
      basic
    </Link>
  );
}
