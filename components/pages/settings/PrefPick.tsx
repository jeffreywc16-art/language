'use client';

import { useState, useTransition } from 'react';
import { updatePrefs } from '@/app/actions/me';
import Icon from '@/components/ui/Icon';
import { Problem } from '@/components/pages/Shell';
import { settled } from '@/lib/result';

// One choice from a short list, saved the moment it's tapped (hearing, friend,
// thinking time). The server checks the value against the catalog.

type Value = string | number | null;
export type PrefOption = { value: Value; label: string; detail?: string };

export default function PrefPick({
  pref,
  options,
  current,
}: {
  pref: 'transcriber' | 'partner' | 'thinkingMs';
  options: PrefOption[];
  current: Value;
}) {
  const [value, setValue] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  const pick = (v: Value) => {
    const before = value;
    setValue(v);
    start(async () => {
      const r = await settled(updatePrefs({ [pref]: v }));
      if (!r.ok) setValue(before);
      setError(r.ok ? null : r.reason);
    });
  };

  return (
    <div>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <li key={String(o.value)}>
              <button
                type="button"
                onClick={() => pick(o.value)}
                aria-pressed={on}
                className="flex w-full items-center gap-3 px-4 py-3 text-left"
              >
                <span className="flex-1">{o.label}</span>
                {o.detail && <span className="text-sm text-ink-faint">{o.detail}</span>}
                <span className={`w-5 ${on ? 'text-accent' : 'text-transparent'}`}>
                  <Icon name="check" size={18} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Problem error={error} />
    </div>
  );
}
