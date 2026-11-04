'use client';

import { useState, useTransition } from 'react';
import { updateName } from '@/app/actions/me';
import { Problem } from '@/components/pages/Shell';
import { settled } from '@/lib/result';

export default function NameForm({ initial }: { initial: string }) {
  const [name, setName] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const r = await settled(updateName(name));
      if (r.ok) setSaved(name.trim());
      setError(r.ok ? null : r.reason);
    });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          className="min-w-0 flex-1 rounded-xl border border-line bg-card px-4 py-2.5"
        />
        <button
          type="submit"
          disabled={pending || name.trim() === saved || !name.trim()}
          className="rounded-full bg-accent px-5 text-sm font-medium text-accent-ink disabled:opacity-40"
        >
          Save
        </button>
      </div>
      <Problem error={error} />
    </form>
  );
}
