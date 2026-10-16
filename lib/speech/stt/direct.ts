import 'server-only';
import { audioBlob, need, ok, poll } from '@/lib/speech/http';

// Transcribers called directly, not through the gateway (ported from Echo's
// lib/stt.ts, where each was compared on Jack's own voice).

export type Direct = (
  audio: Uint8Array,
  mime: string,
  opts: { hints: string[]; pin?: string; terms?: string[] },
) => Promise<string>;

const assemblyai: Direct = async (audio, _mime, { pin }) => {
  const key = need('ASSEMBLYAI_API_KEY');
  const base = 'https://api.assemblyai.com/v2';
  const up = await ok(
    await fetch(`${base}/upload`, {
      method: 'POST',
      headers: { Authorization: key },
      body: Buffer.from(audio),
    }),
    'upload',
  );
  const { upload_url } = (await up.json()) as { upload_url: string };
  const created = await ok(
    await fetch(`${base}/transcript`, {
      method: 'POST',
      headers: { Authorization: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audio_url: upload_url,
        speech_models: ['universal-3-5-pro'],
        ...(pin ? { language_code: pin } : { language_detection: true }),
      }),
    }),
    'transcript',
  );
  const { id } = (await created.json()) as { id: string };
  return poll(async () => {
    const r = (await (
      await fetch(`${base}/transcript/${id}`, { headers: { Authorization: key } })
    ).json()) as {
      status: string;
      text?: string;
      error?: string;
    };
    if (r.status === 'error') throw new Error(r.error ?? 'AssemblyAI error');
    return r.status === 'completed' ? (r.text ?? '') : undefined;
  });
};

const soniox: Direct = async (audio, mime, { hints, pin }) => {
  const auth = { Authorization: `Bearer ${need('SONIOX_API_KEY')}` };
  const base = 'https://api.soniox.com/v1';
  const form = new FormData();
  form.append('file', audioBlob(audio, mime), 'clip.wav');
  const file = (await (
    await ok(await fetch(`${base}/files`, { method: 'POST', headers: auth, body: form }), 'file')
  ).json()) as { id: string };
  const job = (await (
    await ok(
      await fetch(`${base}/transcriptions`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'stt-async-v5',
          file_id: file.id,
          language_hints: pin ? [pin] : hints,
          enable_language_identification: !pin,
        }),
      }),
      'transcription',
    )
  ).json()) as { id: string };
  try {
    await poll(async () => {
      const r = (await (
        await fetch(`${base}/transcriptions/${job.id}`, { headers: auth })
      ).json()) as {
        status: string;
        error_message?: string;
      };
      if (r.status === 'error') throw new Error(r.error_message ?? 'Soniox error');
      return r.status === 'completed' ? true : undefined;
    });
    const t = (await (
      await ok(
        await fetch(`${base}/transcriptions/${job.id}/transcript`, { headers: auth }),
        'transcript',
      )
    ).json()) as {
      tokens: { text: string }[];
    };
    return t.tokens
      .map((x) => x.text)
      .join('')
      .trim();
  } finally {
    // Soniox keeps uploads until deleted.
    void fetch(`${base}/transcriptions/${job.id}`, { method: 'DELETE', headers: auth }).catch(
      () => {},
    );
    void fetch(`${base}/files/${file.id}`, { method: 'DELETE', headers: auth }).catch(() => {});
  }
};

const speechmatics: Direct = async (audio, mime, { hints, pin }) => {
  const auth = { Authorization: `Bearer ${need('SPEECHMATICS_API_KEY')}` };
  const base = 'https://asr.api.speechmatics.com/v2/jobs';
  const form = new FormData();
  form.append('data_file', audioBlob(audio, mime), 'clip.wav');
  form.append(
    'config',
    JSON.stringify({
      type: 'transcription',
      transcription_config: {
        model: 'melia-1',
        language: 'multi',
        language_hints: pin ? [pin] : hints,
      },
    }),
  );
  const { id } = (await (
    await ok(await fetch(`${base}/`, { method: 'POST', headers: auth, body: form }), 'job')
  ).json()) as { id: string };
  await poll(async () => {
    const r = (await (await fetch(`${base}/${id}`, { headers: auth })).json()) as {
      job?: { status: string };
    };
    if (r.job?.status === 'rejected') throw new Error('Speechmatics rejected the job');
    return r.job?.status === 'done' ? true : undefined;
  });
  const res = await ok(
    await fetch(`${base}/${id}/transcript?format=txt`, { headers: auth }),
    'transcript',
  );
  return (await res.text()).trim();
};

/**
 * ElevenLabs Scribe, the premium card checker: given the deck's phrases as key
 * terms it stopped hearing a clipped "je comprends pas" as "Prawn Spa" (Echo,
 * 2026-10-14). It takes at most 4 spaces in a key term.
 */
const elevenlabs: Direct = async (audio, mime, { pin, terms }) => {
  const form = new FormData();
  form.append('model_id', 'scribe_v2');
  if (pin) form.append('language_code', pin);
  for (const t of (terms ?? []).filter((t) => t.split(/\s+/).length <= 5).slice(0, 1000))
    form.append('keyterms', t);
  form.append('file', audioBlob(audio, mime), 'clip.wav');
  const res = await ok(
    await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST',
      headers: { 'xi-api-key': need('ELEVENLABS_API_KEY') },
      body: form,
    }),
    'speech-to-text',
  );
  return (((await res.json()) as { text?: string }).text ?? '').trim();
};

export const DIRECT: Record<string, Direct> = { assemblyai, soniox, speechmatics, elevenlabs };
