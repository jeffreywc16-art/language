'use client';

import { LANGUAGES } from '@/lib/languages';

// The home language: one of the nine, each shown in its own words with the
// English name beside it so anyone can find theirs.
export default function HomePick({
  value,
  onChange,
}: {
  value: string;
  onChange: (code: string) => void;
}) {
  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {LANGUAGES.map((l) => {
        const on = l.code === value;
        return (
          <li key={l.code}>
            <button
              type="button"
              onClick={() => onChange(l.code)}
              aria-pressed={on}
              className={`press flex w-full items-baseline justify-between gap-3 rounded-xl border px-4 py-3 text-left ${
                on ? 'border-accent bg-accent-soft' : 'border-line bg-card'
              }`}
            >
              <span className="font-display text-lg">{l.label}</span>
              {l.label !== l.name && (
                <span className="truncate text-sm text-ink-faint">{l.name}</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
