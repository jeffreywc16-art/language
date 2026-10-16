// 16 kHz mono WAV, made in the browser (ported from Echo): every transcriber
// accepts it (Microsoft's reject WebM), a minute is about 2 MB, and no server
// CPU is spent converting audio.

export const RATE = 16000;

export function encodeWav(pcm: Float32Array, rate = RATE): ArrayBuffer {
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) =>
    [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + pcm.length * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const x = Math.max(-1, Math.min(1, pcm[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return buf;
}

async function render(buffer: AudioBuffer): Promise<Float32Array> {
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(buffer.duration * RATE)), RATE);
  const src = off.createBufferSource();
  src.buffer = buffer;
  src.connect(off.destination);
  src.start();
  return (await off.startRendering()).getChannelData(0);
}

export type Clip = { wav: Blob; seconds: number };

/** A recorder's blob (any format the browser decodes) to WAV. */
export async function toWav(raw: Blob): Promise<Clip> {
  const ctx = new AudioContext();
  const decoded = await ctx.decodeAudioData(await raw.arrayBuffer());
  void ctx.close();
  const pcm = await render(decoded);
  return { wav: new Blob([encodeWav(pcm)], { type: 'audio/wav' }), seconds: decoded.duration };
}

/** Raw samples at the device rate to WAV. */
export async function pcmToWav(blocks: Float32Array[], rate: number): Promise<Clip> {
  const n = blocks.reduce((a, b) => a + b.length, 0);
  const buf = new AudioBuffer({ numberOfChannels: 1, length: Math.max(1, n), sampleRate: rate });
  const ch = buf.getChannelData(0);
  let at = 0;
  for (const b of blocks) {
    ch.set(b, at);
    at += b.length;
  }
  const pcm = await render(buf);
  return { wav: new Blob([encodeWav(pcm)], { type: 'audio/wav' }), seconds: n / rate };
}
