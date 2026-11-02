'use client';

import { LANGUAGES, languageOf } from '@/lib/languages';
import type { Learning } from '@/lib/people/learning';
import Icon from '@/components/ui/Icon';

// The languages someone is learning, in their order, each with how they're
// doing in their own words (context for the partner, never a level system).
// Shared by onboarding and Settings so the same rules look the same.

export default function LearningList({
  home,
  value,
  onChange,
}: {
  home: string;
  value: Learning[];
  onChange: (next: Learning[]) => void;
}) {
  const chosen = new Set(value.map((l) => l.code));
  const addable = LANGUAGES.filter((l) => l.code !== home && !chosen.has(l.code));

  const set = (i: number, level: string) =>
    onChange(value.map((l, j) => (j === i ? { ...l, level } : l)));
  const remove = (i: number) => onChange(value.filter((_, j) => j !== i));
  const up = (i: number) => {
    const next = [...value];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3">
      {value.map((l, i) => {
        const lang = languageOf(l.code);
        return (
          <div key={l.code} className="rounded-xl border border-line bg-card p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="flex-1 font-display text-lg">
                {lang.label}
                {lang.label !== lang.name && (
                  <span className="ml-2 text-sm text-ink-faint">{lang.name}</span>
                )}
              </span>
              {i > 0 && (
                <button
                  type="button"
                  onClick={() => up(i)}
                  className="press rounded-full p-1.5 text-ink-faint"
                  aria-label={`Move ${lang.name} up`}
                >
                  <Icon name="back" size={18} className="rotate-90" />
                </button>
              )}
              <button
                type="button"
                onClick={() => remove(i)}
                className="press rounded-full p-1.5 text-ink-faint"
                aria-label={`Remove ${lang.name}`}
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <input
              value={l.level}
              onChange={(e) => set(i, e.target.value)}
              placeholder="How's it going? e.g. total beginner"
              maxLength={300}
              className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm"
            />
          </div>
        );
      })}
      {addable.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {addable.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => onChange([...value, { code: l.code, level: '' }])}
              className="press inline-flex items-center gap-1 rounded-full bg-sunk px-3 py-1.5 text-sm"
            >
              <Icon name="plus" size={14} />
              {l.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
