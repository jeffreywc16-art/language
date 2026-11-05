import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adminOnly, DOORS, GUARD_CALL, strangerMaySee } from '@/lib/door';

// lib/door.ts is the list of what a request may reach. It cannot drift from
// the code: every route and page is on it, every handler a route exports
// makes its guard's call, and every server action goes through action().

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(relative('.', p).split(sep).join('/'));
  }
  return out;
}

/** The code without its comments, so a comment naming a guard never counts as making it. */
const code = (file: string) =>
  readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

// Anything Next serves from app/ on its own: routes, pages and metadata files.
const SERVED =
  /\/(route|page)\.[jt]sx?$|\/(sitemap|robots|manifest|icon|apple-icon|opengraph-image|twitter-image)\.[jt]sx?$/;

describe('the door list', () => {
  const files = walk('app').filter((f) => SERVED.test(f));

  it('lists everything app/ serves, and nothing that is gone', () => {
    expect(DOORS.map((d) => d.file).sort()).toEqual([...files].sort());
  });

  for (const d of DOORS.filter((x) => x.guard !== 'open')) {
    it(`${d.file} makes its ${d.guard} check`, () => {
      expect(code(d.file)).toMatch(GUARD_CALL[d.guard as keyof typeof GUARD_CALL]);
    });
  }

  // Every handler a route exports is wrapped, and an admin route's every
  // route(...) call ends with { admin: true }.
  for (const d of DOORS.filter((x) => /\/route\.[jt]sx?$/.test(x.file))) {
    it(`${d.file}: every handler is route(...) or open(...)`, () => {
      const text = code(d.file);
      const handlers = [
        ...text.matchAll(/^export\s+(?!const maxDuration\b|const dynamic\b|type\b)(.*)$/gm),
      ];
      for (const [, rest] of handlers) {
        if (d.guard === 'open' && /^const \{ GET, POST \} = handlers;$/.test(rest)) continue;
        expect(rest).toMatch(/^const (GET|POST|PUT|PATCH|DELETE) = (route|open)(<[^>]*>)?\(/);
        if (d.guard === 'person' || d.guard === 'admin') expect(rest).toMatch(/= route/);
      }
      if (d.guard === 'admin') {
        const calls = text.match(/\broute(<[^>]*>)?\(/g) ?? [];
        const admin = text.match(/\{ admin: true \},?\s*\);/g) ?? [];
        expect(admin.length).toBe(calls.length);
      }
    });
  }

  it('every server action signs the person in through action()', () => {
    // Sign-in and sign-out are the only actions open to someone signed out.
    const OPEN = ['signInWithGoogle', 'signInWithInvite', 'signOutAction'];
    for (const file of walk('app/actions')) {
      for (const [, rest] of code(file).matchAll(/^export\s+(?!type\b)(.*)$/gm)) {
        const name = /^(?:async function|const) (\w+)/.exec(rest)?.[1];
        if (name && OPEN.includes(name)) continue;
        expect(`${file}: export ${rest}`).toMatch(/: export const \w+ = action\(/);
      }
    }
  });

  it("only app/actions holds 'use server'", () => {
    const elsewhere = [...walk('app'), ...walk('components'), ...walk('lib')].filter(
      (f) =>
        /\.[jt]sx?$/.test(f) && !f.startsWith('app/actions/') && /['"]use server['"]/.test(code(f)),
    );
    expect(elsewhere).toEqual([]);
  });
});

// A stranger sees home and the open pages; every other address, real or made
// up, is answered as nowhere (proxy.ts), so none can be told from another.
describe('what a stranger may see', () => {
  it('home and the open pages, nothing signed-in, nothing made up', () => {
    for (const p of ['/', '/i/a-code', '/install', '/no-invite', '/privacy', '/terms/'])
      expect(strangerMaySee(p), p).toBe(true);
    for (const p of ['/cards', '/cards/deck', '/me', '/settings', '/credit', '/invites'])
      expect(strangerMaySee(p), p).toBe(false);
    for (const p of ['/admin', '/bakeoff', '/welcome', '/made-up', '/i/a/b', '/privacyx'])
      expect(strangerMaySee(p), p).toBe(false);
  });

  it("Jack's pages are his alone; a friend's pages are not", () => {
    for (const p of ['/admin', '/bakeoff/']) expect(adminOnly(p), p).toBe(true);
    for (const p of ['/', '/cards', '/settings', '/admin/x', '/made-up'])
      expect(adminOnly(p), p).toBe(false);
  });

  it('proxy.ts asks both, before any page streams', () => {
    expect(code('proxy.ts')).toMatch(/strangerMaySee\(path\)/);
    expect(code('proxy.ts')).toMatch(/adminOnly\(path\) && !person\.isAdmin/);
    // Files are left out by a literal dot; a lost backslash once made the
    // matcher leave out every page, and the proxy answered nobody.
    expect(code('proxy.ts')).toContain(String.raw`|.*\\.[^/]*$).*)'`);
  });
});
