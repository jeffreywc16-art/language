'use client';

import { useState, useTransition } from 'react';
import { updateMemory } from '@/app/actions/me';
import Icon from '@/components/ui/Icon';
import { MineBeside, useMine } from '@/components/ui/Mine';
import { Problem } from '@/components/ui/Problem';
import Confirm from '@/components/ui/Confirm';
import { settled } from '@/lib/result';

// Their friend's note about them, theirs to read, correct or wipe. Their
// friend rewrites it after each conversation, so a save names the note it
// replaces, and one made over a newer note is refused with a way on: Keep
// mine, or Show the newer one with their words kept beside it.
export default function MemoryEditor({ initial }: { initial: string }) {
  const [note, setNote] = useState(initial);
  const [draft, setDraft] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A refusal over a newer note: what it says now, and what they tried to save.
  const [newer, setNewer] = useState<{ note: string; theirs: string } | null>(null);
  const [pending, start] = useTransition();
  const { mine, keep, drop } = useMine('memory');

  const save = (text: string, over: string = note) =>
    start(async () => {
      setNewer(null);
      const r = await settled(updateMemory(text, over));
      if (r.ok) {
        setNote(text);
        setDraft(null);
        setClearing(false);
        drop();
      } else if (r.code === 'stale' && r.newer !== undefined) {
        setNewer({ note: r.newer, theirs: text });
        setClearing(false);
      }
      setError(r.ok ? null : r.reason);
    });

  const showNewer = (now: { note: string; theirs: string }) => {
    keep(now.theirs);
    setNote(now.note);
    if (draft !== null) setDraft(now.note);
    setNewer(null);
    setError(null);
  };

  const problem = (
    <Problem
      reason={error}
      stale={
        newer
          ? { keep: () => save(newer.theirs, newer.note), show: () => showNewer(newer) }
          : undefined
      }
    />
  );

  if (draft !== null)
    return (
      <div className="flex flex-col gap-3">
        <textarea
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={16}
          maxLength={20_000}
          className="w-full panel p-4 text-sm leading-relaxed"
        />
        <div className="flex gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => save(draft)}
            className="btn btn-sm"
          >
            {pending ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(null);
              setNewer(null);
              setError(null);
            }}
            className="px-3 py-2 text-sm text-ink-faint"
          >
            Cancel
          </button>
        </div>
        {problem}
        <MineBeside mine={mine} onDrop={drop} />
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      <div className="panel p-4 text-sm leading-relaxed whitespace-pre-wrap">
        {note || (
          <span className="text-ink-faint">
            Nothing yet. Have a conversation and it starts filling in.
          </span>
        )}
      </div>
      {clearing ? (
        <Confirm
          title="Clear what your friend remembers?"
          yes="Yes, clear it"
          doing="Clearing…"
          pending={pending}
          reason={error}
          onYes={() => save('')}
          onNo={() => setClearing(false)}
        >
          Everything in this note goes. Your friend starts learning about you again from your next
          conversation.
        </Confirm>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={() => setDraft(note)} className="btn btn-quiet btn-sm">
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
      {!clearing && problem}
      <MineBeside mine={mine} onDrop={drop} />
    </div>
  );
}
