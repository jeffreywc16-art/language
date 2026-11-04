'use client';

import { useState, useTransition } from 'react';
import { updateMemory } from '@/app/actions/me';
import Icon from '@/components/ui/Icon';
import { Problem } from '@/components/ui/Problem';
import Confirm from '@/components/ui/Confirm';
import { settled } from '@/lib/result';

// Their partner's note about them, theirs to read, correct or wipe.
export default function MemoryEditor({ initial }: { initial: string }) {
  const [note, setNote] = useState(initial);
  const [draft, setDraft] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = (text: string) =>
    start(async () => {
      const r = await settled(updateMemory(text));
      if (r.ok) {
        setNote(text);
        setDraft(null);
        setClearing(false);
      }
      setError(r.ok ? null : r.reason);
    });

  if (draft !== null)
    return (
      <div className="flex flex-col gap-3">
        <textarea
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={16}
          maxLength={20_000}
          className="w-full rounded-2xl border border-line bg-card p-4 text-sm leading-relaxed"
        />
        <div className="flex gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => save(draft)}
            className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-ink disabled:opacity-50"
          >
            {pending ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => setDraft(null)}
            className="px-3 py-2 text-sm text-ink-faint"
          >
            Cancel
          </button>
        </div>
        <Problem reason={error} />
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl border border-line bg-card p-4 text-sm leading-relaxed whitespace-pre-wrap">
        {note || (
          <span className="text-ink-faint">
            Nothing yet. Have a conversation and it starts filling in.
          </span>
        )}
      </div>
      {clearing ? (
        <Confirm
          title="Clear what your partner remembers?"
          yes="Yes, clear it"
          doing="Clearing…"
          pending={pending}
          reason={error}
          onYes={() => save('')}
          onNo={() => setClearing(false)}
        >
          Everything in this note goes. Your partner starts learning about you again from your next
          conversation.
        </Confirm>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setDraft(note)}
            className="inline-flex items-center gap-1.5 rounded-full bg-sunk px-4 py-2 text-sm"
          >
            <Icon name="pencil" size={16} /> Edit
          </button>
          {note && (
            <button
              type="button"
              onClick={() => setClearing(true)}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm text-ink-faint"
            >
              <Icon name="trash" size={16} /> Clear
            </button>
          )}
        </div>
      )}
      {!clearing && <Problem reason={error} />}
    </div>
  );
}
