'use client';

import { useState } from 'react';
import type { Language } from '@/lib/languages';
import Icon from '@/components/ui/Icon';
import { useRecorder } from '@/components/audio/recorder';
import { PATIENCE, reach } from '@/lib/result';

// "I want to say ___": typed, or said in any mix of languages, and the writer
// makes a card (or two or three) for it.
export default function WantToSay({ lang, onAdded }: { lang: Language; onAdded: () => void }) {
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'writing' | 'error'>('idle');
  const rec = useRecorder();

  async function send(body: FormData | string) {
    setState('writing');
    const r = await reach(
      '/api/cards/write',
      {
        method: 'POST',
        ...(typeof body === 'string'
          ? {
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ lang: lang.code, want: body }),
            }
          : { body }),
      },
      PATIENCE.cardWrite,
    );
    if (!r.ok) return setState('error');
    setText('');
    setState('idle');
    onAdded();
  }

  async function mic() {
    if (!rec.recording) return void rec.start().catch(() => setState('error'));
    const clip = await rec.stop();
    if (!clip) return;
    const form = new FormData();
    form.append('lang', lang.code);
    form.append('audio', clip.wav, 'want.wav');
    await send(form);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) void send(text.trim());
      }}
      className="mb-8 flex items-center gap-2 panel p-2"
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={`I want to say… (in any language)`}
        className="min-w-0 flex-1 bg-transparent px-3 py-2 outline-none"
        disabled={state === 'writing'}
      />
      <button
        type="button"
        onClick={() => void mic()}
        className={`rounded-full p-2.5 ${rec.recording ? 'bg-rec text-white' : 'text-ink-faint'}`}
        aria-label="Say it"
        disabled={state === 'writing'}
      >
        <Icon name={rec.recording ? 'stop' : 'mic'} size={20} />
      </button>
      <button type="submit" className="btn btn-sm" disabled={state === 'writing' || !text.trim()}>
        {state === 'writing' ? <span className="spinner !h-4 !w-4" /> : 'Add'}
      </button>
      {state === 'error' && <span className="text-sm text-warn">Try again</span>}
    </form>
  );
}
