'use client';

import { useState, useTransition } from 'react';
import { updateName } from '@/app/actions/me';
import { Problem } from '@/components/ui/Problem';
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
          className="field min-w-0 flex-1"
        />
        <button
          type="submit"
          disabled={pending || name.trim() === saved || !name.trim()}
          className="btn btn-sm"
        >
          Save
        </button>
      </div>
      <Problem reason={error} />
    </form>
  );
}
