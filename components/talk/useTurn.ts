'use client';

import { useCallback, useState } from 'react';
import type { Language } from '@/lib/languages';
import type { Tier } from '@/lib/ai/stacks';
import type { Marks, Segment } from '@/lib/db/schema';
import { feelingOf, type Feeling } from '@/lib/talk/feelings';
import { speaker } from '@/components/audio/speaker';
import { readySentences } from '@/components/audio/sentences';
import { forget, keep } from '@/components/audio/kept';
import type { Conv, Line } from '@/components/talk/types';
import type { Resting } from '@/lib/money/math';
import { PATIENCE, restingOf } from '@/lib/result';

// One turn from the screen's side: post the clip, read the streamed events
// (lib/talk/turn.ts), voice each sentence as soon as it's finished, and keep
// the clip on the phone if anything fails so a retry sends the same audio.

type Hooks = {
  update: (key: string, patch: Partial<Line>) => void;
  append: (line: Line) => void;
  sawTier: (tier: Tier) => void;
  rest: (why: Resting) => void;
  /** The feeling of the moment, for the dragon (components/ui/Emote.tsx). */
  feel: (feeling: Feeling) => void;
};

export function useTurn(languageOf: (code: string) => Language, hooks: Hooks) {
  const [busy, setBusy] = useState(false);
  const { update, append, sawTier, rest, feel } = hooks;

  const run = useCallback(
    async (c: Conv, wav: Blob | null, opts: { key?: string; retry?: boolean } = {}) => {
      const lang = languageOf(c.language);
      setBusy(true);
      const userKey = opts.key ?? `u${Date.now()}`;
      const partnerKey = `p${Date.now()}`;
      if (wav) {
        if (opts.retry) update(userKey, { failed: undefined, pending: true });
        else append({ key: userKey, role: 'user', text: '', pending: true, keptId: userKey });
      }
      let voiced = 0;
      let added = false;
      const addPartner = (text: string) => {
        if (added) return update(partnerKey, { text });
        added = true;
        append({ key: partnerKey, role: 'partner', text, pending: true });
      };
      const voice = (text: string, final: boolean) => {
        const { pieces, upTo } = readySentences(text, voiced, lang.sentenceEnds, final);
        voiced = upTo;
        for (const p of pieces) speaker.enqueue(partnerKey, p, lang.code);
      };
      const fail = async (stage: 'heard' | 'reply') => {
        if (wav) {
          update(userKey, { pending: false, failed: stage });
          await keep({ id: userKey, conversationId: c.id, wav, at: Date.now() });
        } else if (added) update(partnerKey, { pending: false, failed: 'reply' });
        else append({ key: partnerKey, role: 'partner', text: '', failed: 'reply' });
      };

      const form = new FormData();
      form.append('conversationId', c.id);
      if (wav) form.append('audio', wav, 'clip.wav');
      try {
        // Bounded by the route's own limit, so a connection that dies
        // silently still ends the wait, with the clip kept for a retry.
        const res = await fetch('/api/turn', {
          method: 'POST',
          body: form,
          signal: AbortSignal.timeout(PATIENCE.turn),
        });
        if (!res.ok || !res.body) throw new Error(String(res.status));
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buf = '';
        let settled = false;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          let nl: number;
          while ((nl = buf.indexOf('\n')) >= 0) {
            const ev = JSON.parse(buf.slice(0, nl));
            buf = buf.slice(nl + 1);
            if (ev.t === 'tier') sawTier(ev.tier);
            else if (ev.t === 'heard') update(userKey, { text: ev.text });
            else if (ev.t === 'say' || ev.t === 'reply') {
              addPartner(ev.text);
              voice(ev.text, ev.t === 'reply');
            } else if (ev.t === 'recast') update(userKey, { recast: ev.text || null });
            else if (ev.t === 'lines') {
              const marks = (ev.marks ?? {}) as Marks;
              const feeling = feelingOf(ev.feeling);
              update(partnerKey, {
                segments: ev.reply as Segment[],
                marks: { reply: marks.reply },
                feeling,
                pending: false,
              });
              if (wav)
                update(userKey, {
                  recastSegments: ev.recast as Segment[] | null,
                  marks: { said: marks.said, recast: marks.recast },
                  pending: false,
                });
              feel(feeling);
            } else if (ev.t === 'done') {
              settled = true;
              if (wav) void forget(userKey);
            } else if (ev.t === 'error') {
              settled = true;
              if (ev.stage === 'resting') {
                rest(restingOf(String(ev.message)) ?? 'your-day');
                if (wav) await keep({ id: userKey, conversationId: c.id, wav, at: Date.now() });
                update(userKey, { pending: false, failed: 'heard' });
              } else await fail(ev.stage === 'heard' ? 'heard' : 'reply');
            }
          }
        }
        // The stream ended without finishing (the connection dropped).
        if (!settled) await fail(wav ? 'heard' : 'reply');
      } catch {
        await fail(wav ? 'heard' : 'reply');
      } finally {
        setBusy(false);
      }
    },
    [languageOf, update, append, sawTier, rest, feel],
  );

  return { busy, run };
}
