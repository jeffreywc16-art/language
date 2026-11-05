'use client';

import { useCallback, useEffect, useState } from 'react';

// What they typed, kept beside the newer version after a save was refused
// because it changed somewhere else and they chose "Show the newer one"
// (components/ui/Problem.tsx). Visible and copyable, kept on this device
// through a reload, until they save again or throw their words away: a
// refusal must never quietly cost them what they wrote (code-quality 14).
// Worded as in Jack's other apps (Jack, 2026-11-05).

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, text: string | null) {
  try {
    if (text) localStorage.setItem(key, text);
    else localStorage.removeItem(key);
  } catch {
    // Unstorable (a private window): still on the screen until this page closes.
  }
}

/** Their unsaved words for one place, read once the device can be asked. */
export function useMine(place: string) {
  const key = `blethery.mine.${place}`;
  const [mine, setMine] = useState<string | null>(null);
  /* eslint-disable-next-line react-hooks/set-state-in-effect -- the device is only readable after hydration */
  useEffect(() => setMine(read(key)), [key]);
  const keep = useCallback(
    (text: string | null) => {
      const kept = text?.trim() ? text : null;
      write(key, kept);
      setMine(kept);
    },
    [key],
  );
  return { mine, keep, drop: useCallback(() => keep(null), [keep]) };
}

/** Their words beside the newer version: to copy, or to let go. */
export function MineBeside({ mine, onDrop }: { mine: string | null; onDrop: () => void }) {
  const [copied, setCopied] = useState(false);
  if (!mine) return null;
  return (
    <section aria-label="Yours, not saved" className="panel p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-ink-soft">Yours, not saved</span>
        <button
          type="button"
          onClick={() =>
            void navigator.clipboard.writeText(mine).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
          className="btn btn-quiet btn-sm"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p className="mt-2 max-h-60 overflow-y-auto text-sm leading-relaxed whitespace-pre-wrap">
        {mine}
      </p>
      <button
        type="button"
        onClick={onDrop}
        className="mt-2 px-1 py-2 text-sm text-ink-faint underline underline-offset-4"
      >
        Throw mine away
      </button>
    </section>
  );
}
