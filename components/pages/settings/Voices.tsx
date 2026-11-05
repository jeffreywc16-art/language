'use client';

import { useRef, useState } from 'react';
import { updatePrefs } from '@/app/actions/me';
import { languageOf } from '@/lib/languages';
import type { VoicePick } from '@/lib/ai/prefs';
import Icon from '@/components/ui/Icon';
import { Problem } from '@/components/ui/Problem';
import { PATIENCE, reach, settled } from '@/lib/result';

// A voice per language they're learning. Only Jack may audition a voice he
// hasn't chosen (/api/voice takes `pick` from admins only), so a tap here
// saves the voice first and then plays their own voice saying the language's
// sample line.

const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';

export default function Voices({
  codes,
  chosen,
}: {
  codes: string[];
  chosen: Record<string, string>;
}) {
  const [voices, setVoices] = useState(chosen);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  async function choose(code: string, pick: VoicePick, key: string) {
    // Started inside the tap, so the phone lets the real clip play after the awaits.
    const player = (audio.current ??= new Audio());
    player.src = SILENT;
    void player.play().catch(() => {});
    setBusy(key);
    setError(null);
    try {
      if ((voices[code] ?? chosen[code]) !== pick.voice) {
        const r = await settled(updatePrefs({ voices: { [code]: pick } }));
        if (!r.ok) return setError(r.reason);
        setVoices((v) => ({ ...v, [code]: pick.voice }));
      }
      const res = await reach(
        '/api/voice',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: languageOf(code).sample, lang: code }),
        },
        PATIENCE.voice,
      );
      if (!res.ok) return setError(res.reason);
      player.src = URL.createObjectURL(await res.data.blob());
      await player.play().catch(() => setError('Could not play that voice'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {codes.map((code) => {
        const lang = languageOf(code);
        return (
          <div key={code}>
            <p className="mb-2 font-display text-lg">{lang.label}</p>
            <div className="flex flex-wrap gap-2">
              {lang.voices.map((v, i) => {
                const key = `${code}|${v.voice}`;
                const on = (voices[code] ?? chosen[code]) === v.voice;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => void choose(code, v, key)}
                    aria-pressed={on}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm ${
                      on ? 'border-accent bg-accent-soft' : 'border-line bg-card'
                    }`}
                  >
                    {busy === key ? <span className="dots" /> : <Icon name="play" size={14} />}
                    Voice {i + 1}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <Problem reason={error} />
    </div>
  );
}
