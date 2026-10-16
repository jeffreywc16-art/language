import 'server-only';
import { after } from 'next/server';
import { db } from '@/lib/db';
import { cardAttempts } from '@/lib/db/schema';
import { recordingPath, writeBlob } from '@/lib/blob';
import { languageOf } from '@/lib/languages';
import { billFor } from '@/lib/money/tier';
import { hearWithBackup } from '@/lib/speech/stt';
import { cardOf, phrasesOf } from '@/lib/cards/deck';
import { heardIt } from '@/lib/cards/match';
import type { User } from '@/lib/auth/session';

// One answer to one card: heard with the card's language pinned and the deck's
// phrases as key terms, judged by the language's rules, and kept with its
// audio so a wrong verdict can be traced later (Echo, 2026-10-14).

export async function checkAnswer(user: User, cardId: string, audio: Blob) {
  const card = await cardOf(user.id, cardId);
  const { stack, bill } = await billFor(user, 'answer');
  const lang = languageOf(card.language);
  const bytes = new Uint8Array(await audio.arrayBuffer());
  const mime = audio.type || 'audio/wav';
  const t0 = Date.now();
  const { text, by } = await hearWithBackup(bill, stack.checker, stack.checkerBackup, bytes, mime, {
    languages: [lang.code],
    expect: lang,
    terms: await phrasesOf(user.id, card.language),
    job: 'check',
  });
  const ok = heardIt(card.phrase, text, lang, card.reading);
  const ms = Date.now() - t0;
  after(async () => {
    const id = crypto.randomUUID();
    const audioPath = await writeBlob(recordingPath(user.id, 'attempts', id), bytes, mime).catch(
      () => null,
    );
    await db.insert(cardAttempts).values({
      id,
      userId: user.id,
      cardId: card.id,
      phrase: card.phrase,
      heard: text,
      ok,
      checker: by,
      ms,
      bytes: bytes.length,
      audioPath,
    });
  });
  return { text, ok, tier: stack.tier };
}
