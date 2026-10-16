'use client';

import { useCallback, useRef, useState } from 'react';
import { toWav, type Clip } from '@/components/audio/wav';

// The conversation mic: tap to start, tap to stop, with call-mode processing on
// (the app may still be speaking). Ported from Echo.

export const MAX_SECONDS = 120;

export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const done = useRef<((b: Blob | null) => void) | null>(null);

  const start = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    const r = new MediaRecorder(stream);
    chunks.current = [];
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      done.current?.(chunks.current.length ? new Blob(chunks.current, { type: r.mimeType }) : null);
      done.current = null;
    };
    r.start();
    rec.current = r;
    const began = Date.now();
    setSeconds(0);
    setRecording(true);
    timer.current = setInterval(() => {
      const s = Math.floor((Date.now() - began) / 1000);
      setSeconds(s);
      if (s >= MAX_SECONDS && r.state === 'recording') r.stop();
    }, 250);
    navigator.vibrate?.(15);
  }, []);

  /** Stops and hands back the clip as WAV (null if nothing was recorded). */
  const stop = useCallback(async (): Promise<Clip | null> => {
    const r = rec.current;
    if (timer.current) clearInterval(timer.current);
    setRecording(false);
    if (!r || r.state !== 'recording') return null;
    const raw = await new Promise<Blob | null>((resolve) => {
      done.current = resolve;
      r.stop();
    });
    rec.current = null;
    return raw ? toWav(raw) : null;
  }, []);

  return { recording, seconds, start, stop };
}
