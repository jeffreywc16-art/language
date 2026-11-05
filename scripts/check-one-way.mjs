#!/usr/bin/env node
// One way per job, checked. Fails the build when a job's raw ingredients turn
// up outside the one file that does it. The engine is scripts/one-way.mjs,
// the same in every repo (one-way-kit); this file is Blethery's own jobs.
//
// To do a job a new way, change its owner, not this list. An entry in
// `allow` is a file that holds the ingredient for a different reason, said.
//
//   node scripts/check-one-way.mjs      exit 1 on any finding
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { check } from './one-way.mjs';

// Database code never reaches the browser: every lib file that imports the
// database starts with server-only, so a client file importing one fails the
// build. (Blethery's data access is lib/<feature>/, not *Store.ts files, so
// this is said by what a file imports rather than by its name.)
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
const exposed = walk('lib').filter((path) => {
  const text = readFileSync(path, 'utf8');
  return (
    /from '(@\/lib\/db|drizzle-orm|postgres)'/.test(text) &&
    !path.split(/[\\/]/).includes('db') &&
    !text.startsWith("import 'server-only';")
  );
});
if (exposed.length) {
  console.error('One way per job: a file that reaches the database must start with server-only\n');
  for (const path of exposed) console.error(`  ${path}`);
  process.exit(1);
}

check({
  jobs: [
    {
      job: 'a failure',
      ingredient: /\bok:\s*(false|true)\b|instanceof HttpError|'error' in |return \{ error:/,
      owner: ['lib/result.ts', 'lib/auth/wrap.ts'],
      allow: {
        'app/api/cards/attempt/route.ts':
          "`ok` is whether the answer was heard right, the checker's own reply",
        'app/api/e2e/signin/route.ts': 'the staging runner reads only the status',
        'app/api/turn/route.ts': 'a streamed turn says basic mode is resting as its own event',
      },
    },
    {
      job: 'raising a refusal',
      ingredient: /new HttpError\(/,
      owner: ['lib/http.ts'],
    },
    {
      job: 'the signed-in check',
      ingredient: /\bauth\(\)|\bsession\.user\b/,
      owner: ['lib/auth/session.ts'],
    },
    {
      job: 'talking to the database',
      ingredient:
        /from '(drizzle-orm|postgres|@\/lib\/db)'|\bdb\.(query|select|insert|update|delete|transaction)\b/,
      owner: /^lib\//,
      allow: {
        'components/audio/kept.ts': "the phone's own IndexedDB, holding a clip for a retry",
      },
    },
    {
      job: 'a day or a date',
      ingredient:
        /toLocaleDateString|toLocaleTimeString|toLocaleString\(|Intl\.DateTimeFormat|toISOString\(\)\.slice\(0, ?10\)|86_?400_?000|24 \* 60 \* 60|\.get(UTC)?(FullYear|Month|Date|Day|Hours|Minutes)\(\)|toDateString\(|Date\.UTC\(/,
      owner: ['lib/day.ts'],
      allow: {
        'app/layout.tsx':
          'the day/night paper is picked by an inline script before React runs, so it cannot import',
      },
    },
    {
      job: "a call from the browser to the app's API",
      ingredient: /fetch\(\s*['`]\/api/,
      owner: ['lib/result.ts'],
      allow: {
        'components/talk/useTurn.ts':
          'a turn is read as a stream, line by line, and settles itself on every path',
      },
    },
    {
      job: 'an amount of money in words',
      ingredient: /(?<![{\\'])\$\d|\.toFixed\(2\)/,
      owner: ['lib/money/math.ts'],
    },
    {
      // Worked out from the rows on every read, never a stored number nudged
      // by each write (code-quality 22; the stored copy retired 2026-11-05).
      job: "a person's credit",
      ingredient: /supersededBalanceMicros|\bbalance_micros\b|sum\((c\.)?charged_micros\)/,
      owner: ['lib/money/balance.ts'],
      allow: {
        'lib/db/schema/people.ts': 'the retired stored copy itself, kept unread until Jack says',
        'lib/people/user.ts': 'leaves the retired copy out of every read of a person',
      },
    },
    {
      job: 'the price of a call',
      ingredient: /\*\s*(bill\.)?markup\b|\bmarkup\s*\*/,
      owner: ['lib/money/math.ts'],
      allow: {
        'components/pages/price.ts':
          'a per-minute estimate from dollar rates, shown to three places; real charges are priced()',
      },
    },
    {
      // The code travels between server and browser; only lib/result.ts
      // turns it into the sentence a screen shows (Jack, 2026-11-04: Settings
      // showed the raw "resting:your-day").
      job: 'basic mode resting, in code and in words',
      ingredient: /[`'"]resting:|comes back at midnight/,
      owner: ['lib/result.ts'],
    },
    {
      // The AI is "your friend" wherever a person sees it (Jack, 2026-11-04).
      // "partner" stays the code's name for it, never the screen's.
      job: 'naming the AI to a person',
      ingredient: /\b[Yy]our partner\b/,
      owner: [],
    },
    // The screens' jobs.
    {
      job: "a screen's head",
      ingredient: /<h1\b/,
      owner: ['components/ui/PageHead.tsx'],
      allow: { 'components/public/Landing.tsx': 'the wordmark: the brand, not a screen’s name' },
    },
    {
      job: "a section's head",
      ingredient: /<h[23]\b/,
      owner: ['components/ui/SectionHead.tsx'],
      allow: {
        'app/(public)/privacy/page.tsx': 'legal prose, styled by its article',
        'app/(public)/terms/page.tsx': 'legal prose, styled by its article',
        'components/public/Install.tsx': 'a drawn step’s caption',
        'components/ui/BasicSweep.tsx': 'the out-of-credit card’s own title',
      },
    },
    {
      job: 'the way back',
      ingredient: /name="back"/,
      owner: ['components/ui/BackLink.tsx'],
      allow: {
        'components/pages/settings/Links.tsx': 'the arrow turned round, as a row’s chevron',
        'components/pages/languages/LearningList.tsx': 'the arrow turned up, as "move up"',
      },
    },
    {
      job: 'history',
      ingredient: /history\.back\(|router\.back\(|popstate|history\.(push|replace)State/,
      owner: ['components/ui/BackLink.tsx', 'components/ui/navMemory.ts'],
    },
    {
      job: 'asking first',
      ingredient: /(?<![\w.])confirm\(|window\.(confirm|alert|prompt)\(/,
      owner: ['components/ui/Confirm.tsx'],
    },
    {
      job: 'anything over the screen',
      ingredient: /fixed inset-0|role="dialog"|createPortal|<dialog\b/,
      owner: [],
      allow: {
        // Left as they are on purpose: their motion is part of the look
        // (the sheet rising, the sweep), and moving them is a taste change
        // of its own.
        'components/talk/Talk.tsx': 'the word sheet on a phone',
        'components/ui/BasicSweep.tsx': 'the basic-mode sweep and the out-of-credit card',
        'components/ui/DragonFlight.tsx': 'the dragon flying over the screen as the app opens',
      },
    },
    {
      // Buttons, panels, choices and fields are classes in app/globals.css
      // (Jack, 2026-11-04: the chunky Duolingo-ish look); a hand-made one
      // drifts the moment the look changes.
      job: 'a button',
      ingredient: /bg-accent\b[^"`]*text-accent-ink|text-accent-ink[^"`]*bg-accent\b/,
      owner: [],
    },
    {
      job: 'a panel',
      ingredient: /rounded-(xl|2xl|3xl) border border-line bg-card/,
      owner: [],
    },
    {
      job: 'showing a failure',
      ingredient: /role="alert"|text-warn[^"]*">\s*\{/,
      owner: ['components/ui/Problem.tsx'],
      allow: {
        'components/pages/bakeoff/ClipCard.tsx':
          'a transcriber that failed is a result beside the others, not a failure of the screen',
      },
    },
  ],
  browserCalls: { actions: /^@\/app\/actions\// },
  routes: { nav: 'components/ui/nav.ts', backLink: 'components/ui/BackLink.tsx' },
  waits: (route) => `<RouteWait route="${route}" />`,
  // Every page has its own wait (owner, 2026-11-04: a step inside a section
  // never reaches a parent's wait, so the old page sat frozen), or says it is
  // built ahead of time.
  pageWaits: {},
  errorScreens: {
    files: ['app/error.tsx', 'app/not-found.tsx'],
    from: '@/components/ui/ProblemScreen',
  },
  scrollRoom: 'app/globals.css',
  dialogs: {},
  fonts: true,
  gate: true,
  schema: true,
  crons: {
    allow: {
      '/api/cron/memory':
        'reads its markers in R2 first and opens the database only when a conversation is due, or once a day (lib/memory/due.ts)',
    },
  },
});
