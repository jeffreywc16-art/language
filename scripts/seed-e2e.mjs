// Two test people in blethery_test for the staging end-to-end run (signed in
// through /api/e2e/signin): one with credit, one in basic mode. Refuses to run
// against any database but blethery_test.
//
//   node --env-file=.env.test scripts/seed-e2e.mjs

import postgres from 'postgres';

const url = process.env.DATABASE_URL ?? '';
if (!/\/blethery_test(\?|$)/.test(url)) throw new Error('seed-e2e only runs against blethery_test');
const sql = postgres(url, { prepare: false });

const people = [
  { email: 'e2e-premium@example.com', name: 'Premium Tester', balance: 5_000_000 },
  { email: 'e2e-basic@example.com', name: 'Basic Tester', balance: 0 },
];
for (const p of people) {
  const [u] = await sql`
    insert into users (email, name, call_name, home_language, time_zone, balance_micros, onboarded_at)
    values (${p.email}, ${p.name}, ${p.name.split(' ')[0]}, 'en', 'America/Los_Angeles', ${p.balance}, now())
    on conflict (email) do update set balance_micros = excluded.balance_micros, onboarded_at = now()
    returning id`;
  for (const [i, code] of ['fr', 'zh-Hans'].entries())
    await sql`insert into user_languages (user_id, code, level, position) values (${u.id}, ${code}, 'beginner', ${i}) on conflict do nothing`;
  console.log(p.email, u.id);
}
await sql.end();
