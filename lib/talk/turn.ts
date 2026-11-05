import 'server-only';
import { after } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { turns } from '@/lib/db/schema';
import { languageOf } from '@/lib/languages';
import { recordingPath, writeBlob } from '@/lib/blob';
import { gatewayCost, metered } from '@/lib/money/meter';
import { billFor } from '@/lib/money/tier';
import { caught } from '@/lib/result';
import { hearWithBackup } from '@/lib/speech/stt';
import { breathOf, learningOf, personFor } from '@/lib/people/learning';
import { partnerStream, type TurnOut } from '@/lib/talk/partner';
import { toSegments } from '@/lib/talk/segments';
import { marksFor } from '@/lib/talk/marks';
import { words } from '@/lib/cards/match';
import {
  historyMessages,
  OPENER,
  touch,
  turnsOf,
  type Conversation,
} from '@/lib/talk/conversations';
import type { User } from '@/lib/auth/session';

// One turn, as events the screen and the voice can act on before it's done:
//   tier    which stack is answering (the screen sweeps when it turns basic)
//   heard   what the transcriber heard (their turn only)
//   say     the reply so far (the voice speaks each finished sentence)
//   reply   the whole reply
//   recast  their words, the natural way (may be empty)
//   lines   both lines cut into tappable words, the words that pair across
//           them (marks), and the feeling of the moment
//   done    saved; ids of the stored turns
//   error   which stage failed

export type Send = (event: Record<string, unknown>) => void;

export async function runTurn(
  user: User,
  conversation: Conversation,
  audio: Blob | null,
  send: Send,
) {
  const requestId = crypto.randomUUID();
  const { stack, bill } = await billFor(user, 'turn', requestId);
  send({ t: 'tier', tier: stack.tier });
  const lang = languageOf(conversation.language);
  const learning = await learningOf(user.id);
  const history = await turnsOf(conversation.id);
  const t0 = Date.now();
  const timings: Record<string, number> = {};

  let heard = '';
  let bytes: Uint8Array | null = null;
  if (audio) {
    bytes = new Uint8Array(await audio.arrayBuffer());
    try {
      const h = await hearWithBackup(
        bill,
        stack.transcriber,
        stack.transcriberBackup,
        bytes,
        audio.type || 'audio/wav',
        {
          languages: breathOf(user, learning),
        },
      );
      heard = h.text;
      timings.transcribe = Date.now() - t0;
    } catch (e) {
      // The provider's own words stay in the log; the screen only shows which stage failed.
      return send({ t: 'error', stage: 'heard', message: caught(e).reason });
    }
    if (!heard) return send({ t: 'error', stage: 'heard', message: 'Nothing heard' });
    send({ t: 'heard', text: heard });
  }

  const messages = historyMessages(history);
  messages.push({ role: 'user', content: audio ? heard : OPENER });
  const started = Date.now();
  let out: TurnOut;
  try {
    out = await metered(bill, 'partner', stack.partner, async () => {
      let failure: unknown = null;
      const result = await partnerStream(
        stack.partner,
        lang,
        personFor(user, learning, lang.code),
        messages,
        (e) => (failure = e),
      );
      let said = '';
      let replyDone = false;
      for await (const partial of result.partialOutputStream) {
        const p = partial as Partial<TurnOut>;
        if (replyDone) continue;
        if (typeof p.reply === 'string' && p.reply !== said)
          send({ t: 'say', text: (said = p.reply) });
        // The reply is whole once the model has moved on to the next field.
        if (p.recast !== undefined) {
          replyDone = true;
          timings.reply = Date.now() - t0;
          send({ t: 'reply', text: said });
        }
      }
      let value: TurnOut;
      try {
        value = await result.output;
      } catch (e) {
        // The stream's own error says more than "no output".
        throw failure ?? e;
      }
      if (!replyDone) send({ t: 'reply', text: value.reply });
      const usage = await result.usage;
      return {
        value,
        costUsd: gatewayCost(await result.providerMetadata),
        units: { inputTokens: usage.inputTokens ?? 0, outputTokens: usage.outputTokens ?? 0 },
      };
    });
  } catch (e) {
    return send({ t: 'error', stage: 'reply', message: caught(e).reason });
  }

  // A "recast" that only changes punctuation or apostrophes isn't one (gpt-oss
  // does this); showing their own line twice would read as a correction.
  if (words(out.recast).join(' ') === words(heard).join(' ')) out.recast = '';
  send({ t: 'recast', text: audio ? out.recast : '' });
  const reply = toSegments(out.reply, out.replyWords);
  const recast = audio && out.recast ? toSegments(out.recast, out.recastWords) : null;
  const marks = marksFor(out.matches, {
    said: audio ? heard : '',
    recast: audio ? out.recast : '',
    reply: out.reply,
  });
  timings.total = Date.now() - t0;
  send({
    t: 'lines',
    reply: reply.segments,
    recast: recast?.segments ?? null,
    marks,
    feeling: out.feeling,
  });

  const ids: { user?: string; partner?: string } = {};
  if (audio) {
    const [u] = await db
      .insert(turns)
      .values({
        conversationId: conversation.id,
        role: 'user',
        text: heard,
        recast: out.recast || null,
        recastSegments: recast?.segments ?? null,
        marks: { said: marks.said, recast: marks.recast },
        models: { transcriber: stack.transcriber },
        timings,
        at: new Date(started - 1),
      })
      .returning({ id: turns.id });
    ids.user = u.id;
  }
  const [p] = await db
    .insert(turns)
    .values({
      conversationId: conversation.id,
      role: 'partner',
      text: out.reply,
      segments: reply.segments,
      marks: { reply: marks.reply },
      feeling: out.feeling,
      models: { partner: stack.partner },
    })
    .returning({ id: turns.id });
  ids.partner = p.id;
  await touch(conversation.id);
  send({ t: 'done', ...ids });

  // Their recording goes to the private store after the answer is out.
  if (bytes && ids.user) {
    const clip = bytes;
    const turnId = ids.user;
    after(async () => {
      const path = await writeBlob(recordingPath(user.id, 'turns', turnId), clip, 'audio/wav');
      await db.update(turns).set({ audioPath: path }).where(eq(turns.id, turnId));
    });
  }
}
