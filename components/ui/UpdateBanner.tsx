'use client';

import { useEffect, useState } from 'react';

// Ported from Protocol (owner, 2026-09-23: "Did you actually apply them?").
// An installed app can keep running the build it was opened with long after a
// new one is live, and from inside it looks exactly like work that never
// shipped. So whenever the app comes back to the front it asks which build the
// server is on, and says so when that is not the one it is running. Checked
// on focus, not on a timer: the moment that matters is picking the phone up.
export default function UpdateBanner({ build }: { build: string | null }) {
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (!build) return;
    let alive = true;
    async function check() {
      try {
        const res = await fetch('/api/version', { cache: 'no-store' });
        if (!res.ok) return;
        const body = (await res.json()) as { build?: string | null };
        if (alive && body.build && body.build !== build) setStale(true);
      } catch {
        // Offline, or the check failed: say nothing rather than cry wolf.
      }
    }
    void check();
    const onFocus = () => void check();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      alive = false;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [build]);

  if (!stale) return null;

  // Fixed over the page, not sticky in it: a banner that pushes the page down
  // is a layout shift (2026-11-02, Emil Kowalski's rules).
  return (
    <div
      role="status"
      className="drop-in fixed inset-x-0 z-50 border-b border-line bg-card px-5 py-2 text-sm"
      style={{ top: 'env(safe-area-inset-top, 0px)' }}
    >
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mx-auto flex min-h-9 w-full items-center justify-between gap-3"
      >
        <span className="text-ink-soft">A newer version is live.</span>
        <span className="shrink-0 text-accent underline underline-offset-4">Reload</span>
      </button>
    </div>
  );
}
