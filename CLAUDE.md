# Blethery

A voice conversation partner for a small circle of friends: a friend who talks with
you in the language you're learning, remembers who you are, and drills the phrases
you need on hands-free cards. Invite-only, Google sign-in, prepaid credit through
Stripe. Grew out of Echo (`../echo`), Jack's single-user version; the design is
`docs/design.md`.

## Rules that matter

- **The partner just talks** (`lib/talk/partner.ts`): a friend who asks, shares and
  reflects back, and recasts what you said. No grading, scores, levels, scenarios.
  A person's own description of their level is context, not a level system.
  On screen it is always "your friend", never "your partner" (Jack, 2026-11-04;
  the check holds it); "partner" is only the code's name for it.
- **Nothing in your home language from the conversation screen.** Only target-language
  text, icons, and what the person said. App screens (settings, onboarding, credit)
  are English.
- **Languages are records** (`lib/languages.ts`). Nothing else names a language. Only
  languages every model in both stacks handles well are in the catalog.
- **Two stacks** (`lib/ai/stacks.ts`): premium while someone has credit, basic (cheap
  open-weight models, paid by Jack, capped per day) when they don't. Never a hard stop.
- **Every outside call is metered** through `metered()` (`lib/money/meter.ts`) with a
  `Bill`: cost recorded, price = cost x markup charged on the same row.
  A cost that can't be read is estimated from `lib/ai/prices.ts` and marked so.
- **Every route and action goes through one wrapper** (`route()` / `action()` in
  `lib/auth`): it signs the person in, scopes by `user.id`, and turns `HttpError`
  into a response. Don't write try/catch for auth or for turning errors into
  responses anywhere else. Catch only where you recover.
- **Every query that takes an id from the client filters by the user.** A mismatch is
  a 404. Stored file paths (R2, `lib/r2.ts`) start with the user id (the memory cron's
  markers are the one exception).
- **A stranger gets one answer for every private address**, real or made up: `proxy.ts`
  rewrites a page request from anyone not signed in (including a cookie for a deleted
  account; `personFrom()` is the one read of who is asking) to home with a 404 (the
  landing page), before any page can stream; only home and the open pages in
  `lib/door.ts` (`strangerMaySee`) pass. A friend on one of Jack's pages (`adminOnly`)
  gets what their made-up address gets: 404, "Nothing here". `pageUser()` is still the
  gate inside every page. `app/not-found.tsx` stays static: it is every static page's
  boundary too.
- **A save over something that changed since the screen showed it is refused**, not
  written: the store throws `ChangedSince` with what is there now, `action()` answers
  `stale()`, and `Problem` offers Keep mine (saves, naming the newer version) and Show the
  newer one (their words kept beside it, `components/ui/Mine.tsx`). The memory note (their
  friend rewrites it after each conversation) and the languages list work this way. A
  save that can be sent twice names what it moves from (a card review, a credit
  adjustment), so the second moves nothing.
- **Prompts follow Jack's rules:** one strong goal, named frameworks, no examples, no
  word counts, no rule lists. Never post-process a reply with another model.
- **One turn = one streamed structured call**, reply first, so the voice starts on the
  first finished sentence. No streamed audio through functions: clips are 16 kHz WAV
  made in the browser, posted once.
- **Memory** is one markdown note per person (`lib/memory`), rewritten when a
  conversation ends, never on page load. Never mutate data during a render.
- **Let the database sleep.** Neon bills by the hours its compute is awake and
  suspends it after five idle minutes; a cron that queries on a shorter beat keeps it
  up all month. Crons check something outside the database first (`lib/memory/due.ts`).
- **Cards**: the mic opens once per sitting (`components/audio/mic.ts` says why),
  the checker pins the card's language and gets the deck's phrases as key terms, and
  every attempt is kept with its audio. Test card changes with the fake Chrome mic
  before calling them fixed.

## The look

Blethery is a storybook with a playful streak, on purpose unlike Jack's other apps
(Jack, 2026-11-04: "storybook mixed with Duolingo ... a little bit more magical"; it is
a friend you confide in, so playful but not just for kids). Words you read (titles,
the name, your friend's lines) are Alegreya, a storybook serif; controls are round
Nunito. Warm cream by day, storybook indigo by night, a calm jade accent, chunky
buttons that press into their lip, and a round dino-dragon who opens the app (the
clouds part as it flies across to show the name), waits with you while screens load,
and sits on the empty talk and cards screens. In a conversation, words that mean the same thing across a turn carry one blue line wherever they appear, and a tap shows the pair (`lib/talk/marks.ts`; coloured cards were too much, 2026-11-05); each reply carries a feeling, and now and then the dragon crosses the screen to act it out; it does the same on the cards, and holds an empty purse when credit runs out. The mic, the waits and the cards stay
as simple as they were. The app icon is drawn from the dragon
(`npx tsx scripts/make-icons.mjs`).

## Code shape

- Folders by feature: `lib/<feature>/`, `components/<feature>/`. Keep files small
  (about 200 lines is a smell, not a law); split by responsibility, not by size.
- Comments say why, not what. Name the source when porting from Echo.
- Pure logic (money math, matching, scheduling, webhook decisions) lives in files with
  no database or network imports, so it can be unit-tested.
- Tests are barebones: the pure logic, plus `npm run test:db` (user isolation, money,
  invites) against the `blethery_test` database. Never test against live data.

## One way per job

Every job is done one way, and `npm run check` (in `vercel.json`'s build and CI) fails
the build on a hand-made copy: `scripts/check-one-way.mjs` on the shared engine
(`scripts/one-way.mjs`, from `one-way-kit`; never edit it here), knip, jscpd, eslint
`--max-warnings 0`, prettier. To do a job a new way, change its owner.

| Job                             | The one way                                                                                                                                 |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Refusing (bad input, not yours) | throw an `HttpError` helper from `lib/http.ts`                                                                                              |
| Something that can fail         | `Result` = `{ ok: true, data }` or `{ ok: false, reason, code? }`, `lib/result.ts`                                                          |
| Turning a throw into an answer  | `route()` / `open()` / `action()` in `lib/auth/wrap.ts`, nowhere else                                                                       |
| A call from the browser         | an action inside `settled(...)`; the app's API through `reach()` (`lib/result.ts`)                                                          |
| How long a call may take        | `settled()` / `reach()` wait 45 s; a slow AI call passes its `PATIENCE`                                                                     |
| Who is signed in                | `lib/auth/session.ts` (`currentUser`, `requireUser`, `requireAdmin`), `pageUser()`                                                          |
| What a request may reach        | `lib/door.ts`, held to every route and page by `tests/door.test.ts`                                                                         |
| The database                    | only `lib/`, each file starting `import 'server-only'` (eslint + the check)                                                                 |
| Days, zones, clocks, date words | `lib/day.ts`: the person's day in `users.timeZone`, shared things in UTC                                                                    |
| Money in words, prices          | `formatUsd()` and `priced()` in `lib/money/math.ts`; amounts from the constants                                                             |
| A person's credit               | `balance()` / `balanceOf()` in `lib/money/balance.ts`, from the ledger and ai_calls rows; never stored                                      |
| Layers                          | `lib` never imports `app` or `components` (eslint)                                                                                          |
| Where a screen sits, its parent | `ROUTES` in `components/ui/nav.ts`; every page must be in it                                                                                |
| The way back                    | `components/ui/BackLink.tsx`: a step back, else the parent; keeps history too                                                               |
| A screen's head                 | `components/ui/PageHead.tsx` (the way back comes with it); `<h1>` nowhere else                                                              |
| A section's head                | `components/ui/SectionHead.tsx`                                                                                                             |
| Basic mode resting              | `resting()` raises a code; `refusal()` in `lib/result.ts` gives the sentence                                                                |
| Showing a failure               | `Problem` (`components/ui/Problem.tsx`); a whole screen: `ProblemScreen.tsx`                                                                |
| A screen's wait                 | every `loading.tsx` is `<RouteWait>` (`components/ui/Waiting.tsx`)                                                                          |
| Asking first                    | `components/ui/Confirm.tsx`, in place; never the browser's `confirm()`                                                                      |
| A button, panel, choice, field  | `btn` (+ `btn-quiet`, `-sm`, `-lg`, `-round`, `-rec`), `panel`, `choice`, `field` in `app/globals.css`                                      |
| The dragon                      | `components/ui/Dragon.tsx` (moods, faces); the opening lands on a `perch`; feelings only through `maybeEmote()` (`components/ui/Emote.tsx`) |
| Faces                           | `lib/fonts.ts`, from `assets/fonts` (never fetched at build); each slice a family                                                           |
| Tables changing                 | `drizzle/*.sql` by `db:generate`, applied by `db:migrate`; never `drizzle-kit push`                                                         |

## Environments

|                                   | Branch  | Database        | Stripe |
| --------------------------------- | ------- | --------------- | ------ |
| Production                        | main    | `blethery`      | live   |
| Preview (staging)                 | staging | `blethery_test` | test   |
| Local (`.env.local`, `.env.test`) | any     | `blethery_test` | test   |

Both databases live in Blethery's own Neon project, `blethery` (restless-wind-84717045,
free plan: 100 CU-hours a month, about 400 awake hours), so no other app can spend its
hours. The database URLs are plain env vars, not a connected Vercel store.

Build on `staging`; merge to `main` only when staging passes its end-to-end checks.

## Commands

- `npm run dev`; local sign-in as anyone in the test database: `DEV_USER=<email> npm run dev`
- `npm run check` (the gate), `npm run typecheck`, `npm run lint`, `npm run format`
- Tests need Node 22 on this machine: `npx -y node@22.12.0 ./node_modules/vitest/vitest.mjs run`
  - database tests (blethery_test): `npx -y node@22.12.0 --env-file=.env.test ./node_modules/vitest/vitest.mjs run --config vitest.db.config.mts`
  - the language gate (live providers, costs a little): `npx -y node@22.12.0 --env-file=.env.local ./node_modules/vitest/vitest.mjs run --config vitest.live.config.mts`
- Schema changes: edit `lib/db/schema/`, `npm run db:generate` writes the SQL into `drizzle/`;
  read it, then `npm run db:migrate` applies it to `.env.local`'s database (blethery_test, which
  staging reads too). Production applies it itself on deploy (`vercel.json`, production only).
  Never `drizzle-kit push`: it changes tables by guessing (the build refuses a push script).
  `drizzle/0000_baseline.sql` is the schema as it stood on 2026-11-04, recorded as already
  applied in both databases.
- `node --env-file=.env.test scripts/seed-e2e.mjs`: the two staging test people.
- `scripts/import-echo.mjs`: moves Jack's Echo history in (instructions at its top).
- Gateway auth locally: `VERCEL_OIDC_TOKEN` from `vercel env pull` (about 12 h); never
  overwrite `.env.local` with a pull, copy the one line.
