// Moves Jack's Echo history into his Blethery account (docs/design.md, "Moving
// Jack over from Echo"). Run after he has signed in to Blethery once:
//
//   node --env-file=.env.import scripts/import-echo.mjs
//
// .env.import holds ECHO_DATABASE_URL, ECHO_BLOB_TOKEN, DATABASE_URL (Blethery),
// BLOB_READ_WRITE_TOKEN (Blethery) and JACK_EMAIL.
//
// Safe to run again: Echo's ids are kept (both use UUIDs), so a re-run skips
// what's there, updates card progress and conversations that gained turns, and
// copies only recordings not yet copied. Cutover: run once, redirect
// echo.jackjchen.com, run again.

import postgres from 'postgres';
import { get, put } from '@vercel/blob';

const need = (k) => {
  if (!process.env[k]) throw new Error(`${k} is not set`);
  return process.env[k];
};
const echo = postgres(need('ECHO_DATABASE_URL'), { prepare: false });
const blethery = postgres(need('DATABASE_URL'), { prepare: false });
const echoToken = need('ECHO_BLOB_TOKEN');
const toToken = need('BLOB_READ_WRITE_TOKEN');

const [jack] =
  await blethery`select id from users where email = ${need('JACK_EMAIL')} and deleted_at is null`;
if (!jack) throw new Error('Jack has not signed in to Blethery yet');
const jackId = jack.id;

// Echo's segments carried pictures; Blethery's words are just the word and its reading.
const slim = (segments) =>
  segments?.map((s) => ({
    t: s.t,
    w: s.w ? { lemma: s.w.lemma, reading: s.w.reading ?? '' } : null,
  })) ?? null;

async function copyRecording(fromPath, kind, id) {
  const r = await get(fromPath, { access: 'private', token: echoToken, useCache: false });
  if (!r || r.statusCode !== 200) return null;
  const bytes = Buffer.from(await new Response(r.stream).arrayBuffer());
  const path = `${jackId}/${kind}/${id}.wav`;
  await put(path, bytes, {
    access: 'private',
    contentType: 'audio/wav',
    addRandomSuffix: false,
    token: toToken,
    allowOverwrite: true,
  });
  return path;
}

const now = new Date();
const RECENT_LEFT_FOR_MEMORY = 5;

// Conversations: new ones arrive memorized except the most recent few, which the
// memory cron folds into his note (at most ten per pass, so never his whole history).
const convs = await echo`select * from conversations order by last_turn_at asc`;
const recent = new Set(convs.slice(-RECENT_LEFT_FOR_MEMORY).map((c) => c.id));
let added = 0;
for (const c of convs) {
  const [had] = await blethery`select last_turn_at from conversations where id = ${c.id}`;
  if (!had) {
    await blethery`insert into conversations (id, user_id, language, started_at, last_turn_at, memorized_at)
      values (${c.id}, ${jackId}, ${c.language}, ${c.started_at}, ${c.last_turn_at}, ${recent.has(c.id) ? null : now})`;
    added++;
  } else if (had.last_turn_at.getTime() !== c.last_turn_at.getTime()) {
    // It gained turns since the last run: let memory fold it again.
    await blethery`update conversations set last_turn_at = ${c.last_turn_at}, memorized_at = null where id = ${c.id}`;
  }
}

const turns = await echo`select * from turns order by at asc`;
let turnsAdded = 0;
for (const t of turns) {
  const done =
    await blethery`insert into turns (id, conversation_id, role, text, segments, recast, recast_segments, models, timings, at)
    values (${t.id}, ${t.conversation_id}, ${t.role === 'jack' ? 'user' : 'partner'}, ${t.text}, ${blethery.json(slim(t.segments))},
            ${t.recast}, ${blethery.json(slim(t.recast_segments))}, ${blethery.json(t.models ?? null)}, ${blethery.json(t.timings ?? null)}, ${t.at})
    on conflict (id) do nothing returning id`;
  turnsAdded += done.length;
  if (t.audio_path) {
    const [mine] = await blethery`select audio_path from turns where id = ${t.id}`;
    if (!mine.audio_path) {
      const path = await copyRecording(t.audio_path, 'turns', t.id).catch(() => null);
      if (path) await blethery`update turns set audio_path = ${path} where id = ${t.id}`;
    }
  }
}

// Cards: progress (step, due, seen) follows Echo on every run.
const cards = await echo`select * from cards`;
for (const c of cards) {
  await blethery`insert into cards (id, user_id, language, rank, phrase, sounds, cue, cue_language, step, due_at, seen_at, created_at)
    values (${c.id}, ${jackId}, ${c.language}, ${c.rank}, ${c.phrase}, ${c.sounds}, ${c.meaning}, 'en', ${c.step}, ${c.due_at}, ${c.seen_at}, ${c.created_at})
    on conflict (id) do update set step = excluded.step, due_at = excluded.due_at, seen_at = excluded.seen_at`;
}

const attempts = await echo`select * from card_attempts`;
for (const a of attempts) {
  await blethery`insert into card_attempts (id, user_id, card_id, phrase, heard, ok, checker, ms, bytes, at)
    values (${a.id}, ${jackId}, ${a.card_id}, ${a.phrase}, ${a.heard}, ${a.ok}, ${a.checker}, ${a.ms}, ${a.bytes}, ${a.at})
    on conflict (id) do nothing`;
  if (a.audio_path) {
    const [mine] = await blethery`select audio_path from card_attempts where id = ${a.id}`;
    if (!mine.audio_path) {
      const path = await copyRecording(a.audio_path, 'attempts', a.id).catch(() => null);
      if (path) await blethery`update card_attempts set audio_path = ${path} where id = ${a.id}`;
    }
  }
}

// His languages, if he hasn't set them yet: whatever he talked or drilled in.
const used = [...new Set([...convs.map((c) => c.language), ...cards.map((c) => c.language)])];
const [{ n }] =
  await blethery`select count(*)::int as n from user_languages where user_id = ${jackId}`;
if (!n)
  for (const [i, code] of used.entries())
    await blethery`insert into user_languages (user_id, code, position) values (${jackId}, ${code}, ${i}) on conflict do nothing`;

console.log(
  `conversations: ${convs.length} (${added} new), turns: ${turns.length} (${turnsAdded} new), cards: ${cards.length}, attempts: ${attempts.length}`,
);
await echo.end();
await blethery.end();
