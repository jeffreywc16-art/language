// One way per job, checked: the engine every repo runs (one-way-kit). A
// repo's scripts/check-one-way.mjs holds its own jobs and calls check(); this
// file is the same in every repo, copied by the kit's sync.mjs. Edit it in
// one-way-kit/engine/, never in a repo: a copy that differs fails
// `node sync.mjs --check` (owner, 2026-11-03: Desk's and Macro Tracker's
// checks had already grown apart in a day).
//
// The rules, each on when the repo's config names it:
//   jobs          a job's ingredient outside the files that own it
//   stores        a store must start with import 'server-only'
//   browserCalls  every server action a client file calls is settled
//   routes        every page is placed in nav.ts; a screen reaches the way back
//   waits         every loading.tsx says its wait the repo's one way
//   pageWaits     every page has its own wait, or is built ahead of time
//   errorScreens  error.tsx and not-found.tsx re-export the one screen
//   scrollRoom    the page keeps room for the scrollbar, so nothing sways
//   dialogs       never the browser's own confirm, alert or prompt
//   fonts         none of the faces the owner has ruled out
//   gate          the deploy runs `npm run check` before it builds
//   schema        no tool that changes tables by guessing (drizzle-kit push)
//   crons         no background job more often than hourly without a reason
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

/**
 * @typedef {{ job: string, ingredient: RegExp, owner: string[] | RegExp,
 *   allow?: Record<string, string> }} Job
 * @typedef {{
 *   root?: string,
 *   source?: string[],
 *   jobs: Job[],
 *   stores?: RegExp,
 *   browserCalls?: { actions: RegExp, wrappers?: string[] },
 *   routes?: { nav: string, backLink: string },
 *   waits?: (route: string) => string,
 *   pageWaits?: { allow?: Record<string, string> },
 *   errorScreens?: { files: string[], from: string },
 *   scrollRoom?: string,
 *   dialogs?: { allow?: Record<string, string> },
 *   fonts?: boolean,
 *   gate?: boolean,
 *   schema?: boolean,
 *   crons?: { allow?: Record<string, string> },
 * }} Config
 */

/** Runs every rule the config names; returns the findings, one line each. */
export function findings(/** @type {Config} */ config) {
  const root = config.root ?? process.cwd();
  const files = (config.source ?? ['app', 'components', 'lib'])
    .flatMap((d) => walk(join(root, d)))
    .map((p) => ({ path: relative(root, p).split(sep).join('/'), text: readFileSync(p, 'utf8') }));
  const byPath = new Map(files.map((f) => [f.path, f]));
  const out = [];
  const lineOf = (text, index) => text.slice(0, index).split('\n').length;

  // 1. Ingredients outside their owner.
  for (const { job, ingredient, owner, allow = {} } of config.jobs) {
    const owns = (path) => (owner instanceof RegExp ? owner.test(path) : owner.includes(path));
    const flags = ingredient.flags.includes('g') ? ingredient.flags : ingredient.flags + 'g';
    const re = new RegExp(ingredient.source, flags);
    const where =
      owner instanceof RegExp
        ? `Use a file matching ${owner}.`
        : owner.length
          ? `Use ${owner.join(' or ')}.`
          : 'Not done this way.';
    for (const f of files) {
      if (owns(f.path) || f.path in allow) continue;
      const lines = f.text.split('\n');
      for (const m of f.text.matchAll(re)) {
        const line = lineOf(f.text, m.index);
        if (/^\s*(\/\/|\/?\*)/.test(lines[line - 1])) continue; // a comment naming it
        out.push(`${f.path}:${line}  ${job}: done by hand. ${where}`);
      }
    }
  }

  // 2. A store keeps out of the browser: it starts with server-only, so a
  //    client file that imports one fails the build instead of shipping
  //    database or API code.
  if (config.stores) {
    for (const f of files) {
      if (config.stores.test(f.path) && !f.text.startsWith("import 'server-only';"))
        out.push(`${f.path}  a store must start with import 'server-only'.`);
    }
  }

  // 3. A call from the browser always ends its wait: every server action a
  //    client file calls goes through settled() (or a wrapper that settles),
  //    so a dropped connection says so instead of waiting forever.
  if (config.browserCalls) {
    const wrappers = (config.browserCalls.wrappers ?? ['settled\\(\\s*']).join('|');
    for (const f of files) {
      if (!/^'use client';/.test(f.text)) continue;
      for (const m of f.text.matchAll(/import \{([^}]+)\} from '([^']+)';/g)) {
        if (!config.browserCalls.actions.test(m[2])) continue;
        for (const part of m[1].split(',')) {
          const name = part
            .trim()
            .replace(/^type\s+.*$/, '')
            .split(/\s+as\s+/)
            .pop();
          if (!name) continue;
          for (const call of f.text.matchAll(
            new RegExp(`(${wrappers})?(?<![\\w.])${name}\\(`, 'g'),
          )) {
            if (call[1]) continue;
            out.push(
              `${f.path}:${lineOf(f.text, call.index)}  a call from the browser: wrap ${name}() in settled().`,
            );
          }
        }
      }
      // useActionState holds its answer until the server's own request ends,
      // so no time limit can end the wait (Studio's contact form still said
      // "Sending…" after 53 s, 2026-11-04), and handed an action by name it
      // calls it bare. Keep the answer in state and call through settled().
      for (const call of f.text.matchAll(/\buseActionState\b(?=\s*[<(])/g))
        out.push(
          `${f.path}:${lineOf(f.text, call.index)}  a form's wait no time limit can end: keep the answer in state and call through settled().`,
        );
    }
  }

  // 4. Every page is placed in nav.ts's ROUTES, and a screen with a parent
  //    reaches the way back (its page imports it at some depth). A page
  //    nothing places has nowhere for the way back to go.
  const routeOfFile = (path) =>
    '/' +
    path
      .replace(/^app\//, '')
      .replace(/\/?(page|loading)\.tsx$/, '')
      .split('/')
      .filter((s) => s && !/^\(.*\)$/.test(s))
      .join('/');
  // A parallel route's slot (@margin) is part of a page, not a page.
  const pages = files.filter(
    (f) => /^app\/(.*\/)?page\.tsx$/.test(f.path) && !f.path.includes('/@'),
  );
  if (config.routes) {
    const nav = byPath.get(config.routes.nav)?.text ?? '';
    const start = nav.indexOf('export const ROUTES');
    // The table ends at its closing brace, written `};` or `} satisfies …;`.
    const rest = start < 0 ? '' : nav.slice(start);
    const end = rest.search(/\n\}(\s+satisfies\b[^;\n]*)?;/);
    const table = end < 0 ? rest : rest.slice(0, end);
    const routes = new Map();
    for (const m of table.matchAll(
      /'(\/[^']*)':\s*\{\s*kind:\s*'(\w+)'(?:[^}]*?parent:\s*'([^']*)')?/g,
    ))
      routes.set(m[1], { kind: m[2], parent: m[3] });
    const resolve = (from, spec) => {
      const base = spec.startsWith('@/')
        ? spec.slice(2)
        : join(dirname(from), spec).split(sep).join('/');
      for (const ext of ['', '.tsx', '.ts', '/index.tsx', '/index.ts'])
        if (byPath.has(base + ext)) return base + ext;
      return null;
    };
    const reaches = (startPath, target) => {
      const seen = new Set();
      const stack = [startPath];
      while (stack.length) {
        const p = stack.pop();
        if (p === target) return true;
        if (seen.has(p)) continue;
        seen.add(p);
        for (const m of (byPath.get(p)?.text ?? '').matchAll(/from\s+'((?:@\/|\.)[^']+)'/g)) {
          const next = resolve(p, m[1]);
          if (next) stack.push(next);
        }
      }
      return false;
    };
    for (const { path } of pages) {
      const route = routeOfFile(path);
      const r = routes.get(route);
      if (!r) out.push(`${path}  a page nav.ts does not place: add '${route}' to ROUTES.`);
      else if (r.kind === 'screen' && !reaches(path, config.routes.backLink))
        out.push(`${path}  '${route}' has a parent but no way back: head it with PageHead.`);
    }
    for (const [route, r] of routes) {
      if (r.kind === 'screen' && !routes.has(r.parent.split('?')[0]))
        out.push(`${config.routes.nav}  '${route}' goes back to '${r.parent}', not a route.`);
    }
  }

  // 5. A wait is said the repo's one way, in every loading.tsx.
  if (config.waits) {
    for (const f of files.filter((x) => /^app\/(.*\/)?loading\.tsx$/.test(x.path))) {
      const want = config.waits(routeOfFile(f.path));
      if (!f.text.includes(want)) out.push(`${f.path}  a wait: use ${want}.`);
    }
  }

  // 5b. Every page has its own wait (owner, 2026-11-04: a trip clicked from
  //     Balance's Trips sat frozen on the old page, because the only wait was
  //     the app's own and a step inside a section never reaches it). A page
  //     the build makes ahead of time needs none: it says so with
  //     `dynamic = 'force-static'` or `'error'`, and the build holds it.
  if (config.pageWaits) {
    const allow = config.pageWaits.allow ?? {};
    for (const { path, text } of pages) {
      if (path in allow) continue;
      if (byPath.has(join(dirname(path), 'loading.tsx').split(sep).join('/'))) continue;
      if (/export const dynamic = '(force-static|error)'/.test(text)) continue;
      out.push(`${path}  no wait of its own: add loading.tsx beside it.`);
    }
  }

  // 6. A screen that cannot be shown says so the one way.
  if (config.errorScreens) {
    for (const file of config.errorScreens.files) {
      if (!byPath.get(file)?.text.includes(`from '${config.errorScreens.from}'`))
        out.push(`${file}  missing: re-export it from ${config.errorScreens.from}.`);
    }
  }

  // 7. Nothing sways sideways: the page keeps room for the scrollbar, so a
  //    row opening or a page finishing loading never shifts the layout.
  if (
    config.scrollRoom &&
    !/scrollbar-gutter:\s*stable/.test(byPath.get(config.scrollRoom)?.text ?? '')
  )
    out.push(
      `${config.scrollRoom}  no room kept for the scrollbar: html { scrollbar-gutter: stable }.`,
    );

  // 8. The app's own confirm sheet, never the browser's. A method someone
  //    else declares (an install event's `prompt(): Promise<void>`) is not one.
  if (config.dialogs) {
    const allow = config.dialogs.allow ?? {};
    const dialog = /(?<![\w.$])(?:window\.)?(confirm|alert|prompt)\((?!\)\s*:)/g;
    for (const f of files) {
      if (!/\.tsx?$/.test(f.path) || f.path in allow) continue;
      const lines = f.text.split('\n');
      for (const m of f.text.matchAll(dialog)) {
        const line = lineOf(f.text, m.index);
        if (/^\s*(\/\/|\/?\*)/.test(lines[line - 1])) continue;
        out.push(`${f.path}:${line}  the browser's own ${m[1]}(): use the app's sheet.`);
      }
    }
  }

  // 9. Type: Literata and IBM Plex, never the faces ruled out, served from
  //    the repo's own files: a build that fetches its fonts from Google fails
  //    whenever Google doesn't answer (Protocol's and Studio's production
  //    builds, 2026-11-04).
  if (config.fonts) {
    const banned = /\b(Inter|Geist(?:_Mono)?|Space[_ ]Grotesk|Instrument[_ ]Serif|Fraunces)\b/;
    for (const f of files) {
      for (const m of f.text.matchAll(/from 'next\/font\/google'/g))
        out.push(
          `${f.path}:${lineOf(f.text, m.index)}  fonts fetched at build: use next/font/local.`,
        );
      const fromFont = [
        ...f.text.matchAll(/import \{([^}]+)\} from 'next\/font\/(?:google|local)'/g),
      ];
      // In a stylesheet, or set from code (Desk sets most faces inline).
      const faces = [
        ...f.text.matchAll(/font-family:([^;]+);/g),
        ...f.text.matchAll(/fontFamily:\s*(['"`][^\n]*)/g),
      ];
      for (const m of [...fromFont, ...faces])
        if (banned.test(m[1]))
          out.push(
            `${f.path}:${lineOf(f.text, m.index)}  a face ruled out: ${m[1].match(banned)[1]}.`,
          );
    }
  }

  // The last three read the repo's own config files.
  const rootJson = (name) => {
    try {
      return JSON.parse(readFileSync(join(root, name), 'utf8'));
    } catch {
      return null;
    }
  };
  const vercel = rootJson('vercel.json');

  // 10. Nothing ships around the checks.
  if (config.gate && !/^npm run check\b/.test(vercel?.buildCommand ?? ''))
    out.push(`vercel.json  the build must start with npm run check.`);

  // 11. Tables change by explicit SQL only: drizzle-kit push guesses and can
  //     drop what it doesn't know (generate, read, then migrate instead).
  if (config.schema) {
    for (const [name, script] of Object.entries(rootJson('package.json')?.scripts ?? {}))
      if (/drizzle-kit(\/bin\.cjs)? push|prisma db push/.test(script))
        out.push(`package.json  "${name}" changes tables by guessing: generate SQL, then migrate.`);
  }

  // 12. Let the database sleep: a job more often than hourly needs a reason
  //     (it checks something outside the database first). Protocol's
  //     5-minute cron once kept it awake into an outage.
  if (config.crons) {
    const allow = config.crons.allow ?? {};
    for (const { path, schedule } of vercel?.crons ?? []) {
      const [minute, hour] = schedule.split(/\s+/);
      if (/^\d+$/.test(minute) && hour !== undefined) continue;
      if (path in allow) continue;
      out.push(
        `vercel.json  ${path} runs "${schedule}", more often than hourly: say why in crons.allow.`,
      );
    }
  }

  return { out, files: files.length, pages: pages.length };
}

/** The check a repo's build runs: prints the findings and exits 1 on any. */
export function check(/** @type {Config} */ config) {
  const { out, files } = findings(config);
  if (out.length) {
    console.error(`One way per job: ${out.length} finding(s)\n`);
    for (const f of out) console.error(`  ${f}`);
    process.exit(1);
  }
  console.log(`One way per job: ${config.jobs.length} jobs, ${files} files, no copies.`);
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(tsx?|css|mjs)$/.test(name)) out.push(path);
  }
  return out;
}
