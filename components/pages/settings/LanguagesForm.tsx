'use client';

import { useState, useTransition } from 'react';
import { updateLanguages } from '@/app/actions/me';
import { LANGUAGES } from '@/lib/languages';
import type { Learning } from '@/lib/people/learning';
import LearningList from '@/components/pages/languages/LearningList';
import { Problem } from '@/components/ui/Problem';
import { settled } from '@/lib/result';

// Home plus the languages they're learning, saved together because the rules
// tie them (at least one to learn, none equal to home; lib/people/profile.ts).

export default function LanguagesForm({
  home: initialHome,
  learning: initialLearning,
}: {
  home: string;
  learning: Learning[];
}) {
  const [home, setHome] = useState(initialHome);
  const [learning, setLearning] = useState(initialLearning);
  const [saved, setSaved] = useState(JSON.stringify([initialHome, initialLearning]));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify([home, learning]) !== saved;

  const pickHome = (code: string) => {
    setHome(code);
    setLearning((ls) => ls.filter((l) => l.code !== code));
  };

  const save = () =>
    start(async () => {
      const r = await settled(updateLanguages(home, learning));
      if (r.ok) setSaved(JSON.stringify([home, learning]));
      setError(r.ok ? null : r.reason);
    });

  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-center justify-between gap-3">
        <span className="shrink-0">Home language</span>
        <select
          value={home}
          onChange={(e) => pickHome(e.target.value)}
          className="min-w-0 rounded-xl border border-line bg-card px-3 py-2"
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label === l.name ? l.label : `${l.label} (${l.name})`}
            </option>
          ))}
        </select>
      </label>
      <div>
        <p className="mb-2">Learning</p>
        <LearningList home={home} value={learning} onChange={setLearning} />
      </div>
      <p className="text-sm text-ink-faint">
        Removing a language hides its conversations and cards. Add it back and they come back too.
      </p>
      {dirty && (
        <button
          type="button"
          onClick={save}
          disabled={pending || !learning.length}
          className="self-start rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-ink disabled:opacity-40"
        >
          {pending ? 'Saving…' : 'Save languages'}
        </button>
      )}
      <Problem reason={error} />
    </div>
  );
}
