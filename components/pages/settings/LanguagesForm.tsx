'use client';

import { useState, useTransition } from 'react';
import { updateLanguages } from '@/app/actions/me';
import { LANGUAGES } from '@/lib/languages';
import type { Learning } from '@/lib/people/learning';
import LearningList from '@/components/pages/languages/LearningList';
import { MineBeside, useMine } from '@/components/ui/Mine';
import { Problem } from '@/components/ui/Problem';
import { settled } from '@/lib/result';

// Home plus the languages they're learning, saved together because the rules
// tie them (at least one to learn, none equal to home; lib/people/profile.ts).
// A save names the list it replaces, so one made over a list changed in
// another tab is refused with a way on: Keep mine, or Show the newer one with
// their list kept beside it.

type Languages = { home: string; learning: Learning[] };

const key = (l: Languages) => JSON.stringify([l.home, l.learning]);

/** A list in words, for keeping beside the newer one. */
function describe(l: Languages): string {
  const name = (code: string) => LANGUAGES.find((x) => x.code === code)?.label ?? code;
  const learning = l.learning.map((x) => (x.level ? `${name(x.code)} (${x.level})` : name(x.code)));
  return `Home: ${name(l.home)}\nLearning: ${learning.join(', ')}`;
}

export default function LanguagesForm({
  home: initialHome,
  learning: initialLearning,
}: {
  home: string;
  learning: Learning[];
}) {
  const [home, setHome] = useState(initialHome);
  const [learning, setLearning] = useState(initialLearning);
  // The list as last saved or shown: what a save names as the one it replaces.
  const [shown, setShown] = useState<Languages>({ home: initialHome, learning: initialLearning });
  const [error, setError] = useState<string | null>(null);
  const [newer, setNewer] = useState<{ now: Languages; theirs: Languages } | null>(null);
  const [pending, start] = useTransition();
  const { mine, keep, drop } = useMine('languages');
  const dirty = key({ home, learning }) !== key(shown);

  const pickHome = (code: string) => {
    setHome(code);
    setLearning((ls) => ls.filter((l) => l.code !== code));
  };

  const save = (over: Languages = shown) =>
    start(async () => {
      setNewer(null);
      const theirs = { home, learning };
      const r = await settled(updateLanguages(home, learning, over));
      if (r.ok) {
        setShown(r.data);
        setHome(r.data.home);
        setLearning(r.data.learning);
        drop();
      } else if (r.code === 'stale' && r.newer) {
        setNewer({ now: JSON.parse(r.newer) as Languages, theirs });
      }
      setError(r.ok ? null : r.reason);
    });

  const showNewer = ({ now, theirs }: { now: Languages; theirs: Languages }) => {
    keep(describe(theirs));
    setHome(now.home);
    setLearning(now.learning);
    setShown(now);
    setNewer(null);
    setError(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-center justify-between gap-3">
        <span className="shrink-0">Home language</span>
        <select value={home} onChange={(e) => pickHome(e.target.value)} className="field min-w-0">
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
          onClick={() => save()}
          disabled={pending || !learning.length}
          className="btn btn-sm self-start"
        >
          {pending ? 'Saving…' : 'Save languages'}
        </button>
      )}
      <Problem
        reason={error}
        stale={newer ? { keep: () => save(newer.now), show: () => showNewer(newer) } : undefined}
      />
      <MineBeside mine={mine} onDrop={drop} />
    </div>
  );
}
