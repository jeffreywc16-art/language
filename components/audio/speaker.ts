'use client';

import type { VoicePick } from '@/lib/ai/prefs';
import type { Tier } from '@/lib/ai/stacks';
import { PATIENCE, reach } from '@/lib/result';

// The friend's voice in the browser (ported from Echo). One <audio> element for
// the whole session: the first tap unlocks it on mobile, later lines reuse it.
// Lines are fetched from /api/voice ahead of playing and cached, so a replay
// (or a slower replay: the same audio at a lower rate, pitch kept) costs
// nothing. Each response says which tier made it, so the screen can sweep
// into basic mode the moment credit runs out.

type Item = {
  key: string;
  text: string;
  lang: string;
  rate: number;
  pick?: VoicePick;
  done?: () => void;
};

// Cartesia limits concurrent requests per plan, so at most two voice fetches
// are in flight from one phone; the rest wait their turn in order.
const MAX_IN_FLIGHT = 2;
let inFlight = 0;
const waiting: (() => void)[] = [];
async function slot<T>(run: () => Promise<T>): Promise<T> {
  if (inFlight >= MAX_IN_FLIGHT) await new Promise<void>((r) => waiting.push(r));
  inFlight++;
  try {
    return await run();
  } finally {
    inFlight--;
    waiting.shift()?.();
  }
}

const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';

class Speaker {
  private el: HTMLAudioElement | null = null;
  private cache = new Map<string, Promise<string>>();
  private queue: Item[] = [];
  private playing = false;
  private listeners = new Set<(on: boolean, key: string | null) => void>();
  private current: string | null = null;
  private finish: (() => void) | null = null;
  onError: ((key: string) => void) | null = null;
  onTier: ((tier: Tier) => void) | null = null;

  private audio() {
    if (!this.el) {
      this.el = new Audio();
      this.el.preservesPitch = true;
    }
    return this.el;
  }

  /** Call from a tap: lets later lines play without one. */
  unlock() {
    const a = this.audio();
    a.src = SILENT;
    void a.play().catch(() => {});
  }

  subscribe(fn: (on: boolean, key: string | null) => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn(this.playing, this.current);
  }

  private fetchUrl(text: string, lang: string, pick?: VoicePick): Promise<string> {
    const key = `${lang}|${pick ? JSON.stringify(pick) : ''}|${text}`;
    let p = this.cache.get(key);
    if (!p) {
      p = slot(async () => {
        const res = await reach(
          '/api/voice',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, lang, pick }),
          },
          PATIENCE.voice,
        );
        if (!res.ok) throw new Error(res.reason);
        const r = res.data;
        const tier = r.headers.get('X-Tier');
        if (tier === 'premium' || tier === 'basic') this.onTier?.(tier);
        return URL.createObjectURL(await r.blob());
      });
      p.catch(() => this.cache.delete(key));
      this.cache.set(key, p);
    }
    return p;
  }

  /** Adds a piece to the end of what is being said. */
  enqueue(key: string, text: string, lang: string, rate = 1, pick?: VoicePick) {
    if (!text.trim()) return;
    void this.fetchUrl(text, lang, pick).catch(() => {});
    this.queue.push({ key, text, lang, rate, pick });
    if (!this.playing) void this.next();
  }

  /** Adds a piece and resolves once it has been said (or skipped, or stopped). */
  sayInTurn(key: string, text: string, lang: string, rate = 1): Promise<void> {
    return new Promise((done) => {
      if (!text.trim()) return done();
      void this.fetchUrl(text, lang).catch(() => {});
      this.queue.push({ key, text, lang, rate, done });
      if (!this.playing) void this.next();
    });
  }

  /** Fetches ahead so the next piece starts without a gap. */
  prefetch(text: string, lang: string) {
    if (text.trim()) void this.fetchUrl(text, lang).catch(() => {});
  }

  /** Stops whatever is playing and says this instead. */
  say(key: string, text: string, lang: string, rate = 1, pick?: VoicePick) {
    this.stop();
    this.enqueue(key, text, lang, rate, pick);
  }

  stop() {
    for (const q of this.queue) q.done?.();
    this.finish?.();
    this.queue = [];
    const a = this.el;
    if (a) {
      a.pause();
      a.onended = null;
    }
    this.playing = false;
    this.current = null;
    this.emit();
  }

  private async next() {
    const item = this.queue.shift();
    if (!item) {
      this.playing = false;
      this.current = null;
      this.emit();
      return;
    }
    this.playing = true;
    this.current = item.key;
    this.emit();
    let finished = false;
    this.finish = () => {
      if (finished) return;
      finished = true;
      this.finish = null;
      item.done?.();
    };
    try {
      const url = await this.fetchUrl(item.text, item.lang, item.pick);
      if (!this.playing) return this.finish?.();
      const a = this.audio();
      a.src = url;
      a.playbackRate = item.rate;
      a.onended = () => {
        this.finish?.();
        void this.next();
      };
      await a.play();
    } catch {
      this.onError?.(item.key);
      this.finish?.();
      void this.next();
    }
  }
}

export const speaker = typeof window === 'undefined' ? (null as unknown as Speaker) : new Speaker();
