'use client';

import { useEffect, useState } from 'react';
import { LANGUAGES } from '@/lib/languages';
import type { VoicePick } from '@/lib/ai/prefs';
import { speaker } from '@/components/audio/speaker';
import Icon from '@/components/ui/Icon';
import SectionHead from '@/components/ui/SectionHead';

// Voice audition (ported from Echo's Bakeoff): every premium voice the
// catalog offers for a language, and its basic voice, saying the same line.
// Only admins may pass `pick` to /api/voice. Replacing a voice is a change to
// lib/languages.ts, since every voice there passed the language check.

export default function Voices() {
  const [code, setCode] = useState(LANGUAGES[0].code);
  const lang = LANGUAGES.find((l) => l.code === code)!;
  const [text, setText] = useState(lang.sample);
  const [failed, setFailed] = useState<Set<string>>(new Set());

  useEffect(() => {
    speaker.onError = (key) => setFailed((s) => new Set(s).add(key));
    return () => {
      speaker.onError = null;
    };
  }, []);

  const choose = (c: string) => {
    setCode(c);
    setText(LANGUAGES.find((l) => l.code === c)!.sample);
  };

  const options: { label: string; pick: VoicePick }[] = [
    ...lang.voices.map((v, i) => ({
      label: `Voice ${i + 1}${i === 0 ? ' (default)' : ''}`,
      pick: v,
    })),
    { label: 'Basic voice', pick: lang.basicVoice },
  ];

  const play = (key: string, pick: VoicePick) => {
    setFailed((s) => {
      const n = new Set(s);
      n.delete(key);
      return n;
    });
    speaker.unlock();
    speaker.say(key, text, code, 1, pick);
  };

  return (
    <section>
      <SectionHead>Which voice sounds like a native friend?</SectionHead>
      <p className="mb-4 text-sm text-ink-faint">
        Same line, every voice. Edit the line to try your own.
      </p>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {LANGUAGES.map((l) => (
          <button
            key={l.code}
            type="button"
            onClick={() => choose(l.code)}
            className={`rounded-full px-3.5 py-1.5 text-sm ${code === l.code ? 'bg-accent text-accent-ink' : 'bg-sunk'}`}
          >
            {l.label}
          </button>
        ))}
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        className="mb-4 w-full rounded-xl border border-line bg-card p-3 font-display text-lg"
      />
      <ul className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => {
          const key = `audition|${o.pick.provider}|${o.pick.model}|${o.pick.voice}`;
          return (
            <li
              key={key}
              className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2"
            >
              <button
                type="button"
                onClick={() => play(key, o.pick)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent"
                aria-label={`Play ${o.label}`}
              >
                <Icon name="play" size={15} />
              </button>
              <span className="flex-1 text-sm">
                {o.label}
                <span className="ml-2 font-mono text-xs text-ink-faint">{o.pick.model}</span>
                {failed.has(key) && <span className="ml-2 text-warn">failed</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
