'use client';

import { pcmToWav, type Clip } from '@/components/audio/wav';

/**
 * The cards' hands-free mic (Echo, 2026-10-14 rewrite). Correct answers were
 * coming back as nonsense: the old listener reopened the microphone for every
 * answer (on Android that takes a moment, so the start was lost), set its noise
 * level from the first 0.3 s (while they might already be talking), and stopped
 * after 1.2 s of quiet (mid-phrase for a beginner).
 *
 * So the mic opens once per sitting and captures raw samples continuously; an
 * answer starts the instant listen() is called. Call-mode processing is off:
 * the app never listens while it speaks, and call mode lowers playback volume
 * on Android. The noise floor is the quietest recent moment, measured all the
 * time.
 */
const WORKLET = `class Tap extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor('tap',Tap)`;

export type ListenOpts = {
  /** Quiet after speech that ends the answer. */
  quietMs?: number;
  /** Give up if nothing is said for this long; null waits until they speak. */
  noSpeechMs?: number | null;
  maxMs?: number;
  signal?: AbortSignal;
  /**
   * They tapped the mic to say they're done (Jack, 2026-11-05: background
   * noise kept the answer open and the card never moved on). Ends the answer
   * now and keeps what was recorded, even if the noise gate never heard them.
   */
  finish?: AbortSignal;
  onLevel?: (speaking: boolean) => void;
  /** Called once, the moment they start talking (stops the thinking ring). */
  onSpeech?: () => void;
};

export class Mic {
  private chunks: Float32Array[] | null = null;
  private recent: number[] = [];
  private level = 0;

  private constructor(
    private stream: MediaStream,
    private ctx: AudioContext,
  ) {}

  /** Call from a tap (the audio context needs one). */
  static async open(): Promise<Mic> {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
    });
    const ctx = new AudioContext();
    await ctx.resume();
    await ctx.audioWorklet.addModule(
      URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' })),
    );
    const mic = new Mic(stream, ctx);
    const tap = new AudioWorkletNode(ctx, 'tap');
    const mute = ctx.createGain();
    mute.gain.value = 0;
    ctx.createMediaStreamSource(stream).connect(tap).connect(mute).connect(ctx.destination);
    tap.port.onmessage = (e: MessageEvent<Float32Array>) => mic.take(e.data);
    return mic;
  }

  private take(block: Float32Array) {
    if (this.chunks) this.chunks.push(block);
    let sum = 0;
    for (const v of block) sum += v * v;
    // A short moving level, and the quietest of the last couple of seconds.
    this.level = this.level * 0.8 + Math.sqrt(sum / block.length) * 0.2;
    this.recent.push(this.level);
    if (this.recent.length > 700) this.recent.shift();
  }

  private floor() {
    let m = Infinity;
    for (let i = 0; i < this.recent.length; i += 8) m = Math.min(m, this.recent[i]);
    return Number.isFinite(m) ? m : 0.005;
  }

  /** Waits for them to speak and stops after a quiet; null if nothing was said. */
  async listen(opts: ListenOpts = {}): Promise<Clip | null> {
    const {
      quietMs = 1600,
      noSpeechMs = 7000,
      maxMs = 30000,
      signal,
      finish,
      onLevel,
      onSpeech,
    } = opts;
    if (this.ctx.state !== 'running') await this.ctx.resume();
    const threshold = Math.max(0.01, this.floor() * 3);
    this.chunks = [];
    const began = Date.now();
    let heard = false;
    let lastLoud = 0;
    await new Promise<void>((done) => {
      const tick = setInterval(() => {
        const now = Date.now();
        const loud = this.level > threshold;
        if (loud) {
          if (!heard) onSpeech?.();
          heard = true;
          lastLoud = now;
        }
        onLevel?.(loud);
        const silentTooLong = !heard && noSpeechMs !== null && now - began > noSpeechMs;
        if (
          signal?.aborted ||
          finish?.aborted ||
          (heard && now - began > maxMs) ||
          (heard && now - lastLoud > quietMs) ||
          silentTooLong
        ) {
          clearInterval(tick);
          done();
        }
      }, 50);
    });
    const blocks = this.chunks;
    this.chunks = null;
    if (signal?.aborted || !blocks.length || !(heard || finish?.aborted)) return null;
    return pcmToWav(blocks, this.ctx.sampleRate);
  }

  close() {
    this.stream.getTracks().forEach((t) => t.stop());
    void this.ctx.close();
  }
}
