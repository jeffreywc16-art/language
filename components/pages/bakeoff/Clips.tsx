'use client';

import { useState } from 'react';
import { useRecorder } from '@/components/audio/recorder';
import { speaker } from '@/components/audio/speaker';
import Icon from '@/components/ui/Icon';
import ClipCard, { type Clip, type Result } from '@/components/pages/bakeoff/ClipCard';
import { reach, REASON } from '@/lib/result';
import SectionHead from '@/components/ui/SectionHead';
import { Problem } from '@/components/ui/Problem';

// Which transcriber hears Jack best (ported from Echo's Bakeoff): record one
// clip, every transcriber hears the same audio, side by side.

export default function Clips({
  initial,
  transcribers,
  current,
}: {
  initial: Clip[];
  transcribers: { id: string; label: string }[];
  current: string;
}) {
  const rec = useRecorder();
  const [clips, setClips] = useState(initial);
  const [running, setRunning] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mark = (k: string, on: boolean) =>
    setRunning((s) => {
      const n = new Set(s);
      if (on) n.add(k);
      else n.delete(k);
      return n;
    });

  async function runOne(clipId: string, transcriber: string) {
    const k = `${clipId}|${transcriber}`;
    mark(k, true);
    const r = await reach(`/api/clips/${clipId}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcriber }),
    });
    const result: Result = r.ok
      ? await r.data.json().catch(() => ({ text: '', ms: 0, error: REASON.unexpected }))
      : { text: '', ms: 0, error: r.reason };
    setClips((cs) =>
      cs.map((c) =>
        c.id === clipId ? { ...c, results: { ...c.results, [transcriber]: result } } : c,
      ),
    );
    mark(k, false);
  }

  const runAll = (clipId: string) => Promise.all(transcribers.map((t) => runOne(clipId, t.id)));

  async function record() {
    if (!rec.recording) {
      speaker.unlock();
      await rec.start();
      return;
    }
    const clip = await rec.stop();
    if (!clip) return;
    setSaving(true);
    const form = new FormData();
    form.append('audio', clip.wav, 'clip.wav');
    form.append('seconds', String(Math.round(clip.seconds)));
    const r = await reach('/api/clips', { method: 'POST', body: form });
    setSaving(false);
    if (!r.ok) return setError(r.reason);
    setError(null);
    const { id } = (await r.data.json()) as { id: string };
    setClips((cs) => [
      { id, seconds: Math.round(clip.seconds), at: new Date().toISOString(), results: {} },
      ...cs,
    ]);
    void runAll(id);
  }

  return (
    <section className="mb-12">
      <SectionHead>Which transcriber hears you best?</SectionHead>
      <p className="mb-4 text-sm text-ink-faint">
        Talk the way you actually talk: mix languages, hesitate, trail off. Every transcriber hears
        the same clip.
      </p>
      <button
        type="button"
        onClick={() => void record()}
        disabled={saving}
        className={`mb-2 flex h-14 items-center gap-3 rounded-full px-6 font-medium shadow-lift ${
          rec.recording ? 'bg-rec text-white' : 'bg-accent text-accent-ink'
        }`}
      >
        <Icon name={rec.recording ? 'stop' : 'mic'} />
        {saving ? 'Saving…' : rec.recording ? `Stop (${rec.seconds}s)` : 'Record a clip'}
      </button>
      <Problem reason={error} className="mb-4" />
      <div className="mt-4 flex flex-col gap-6">
        {clips.map((c) => (
          <ClipCard
            key={c.id}
            clip={c}
            transcribers={transcribers}
            current={current}
            running={running}
            onRerun={() => void runAll(c.id)}
          />
        ))}
      </div>
    </section>
  );
}
