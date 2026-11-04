import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOORS, GUARD_CALL } from '@/lib/door';

// lib/door.ts is the list of what a request may reach. It cannot drift from
// the code: every route and page is on it, and each makes its guard's call.

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(relative('.', p).split(sep).join('/'));
  }
  return out;
}

describe('the door list', () => {
  const files = walk('app').filter((f) => /\/(route\.ts|page\.tsx)$/.test(f));

  it('lists every route and page, and nothing that is gone', () => {
    expect(DOORS.map((d) => d.file).sort()).toEqual([...files].sort());
  });

  for (const d of DOORS.filter((x) => x.guard !== 'open')) {
    it(`${d.file} makes its ${d.guard} check`, () => {
      expect(readFileSync(d.file, 'utf8')).toMatch(GUARD_CALL[d.guard as keyof typeof GUARD_CALL]);
    });
  }

  it('every server action signs the person in through action()', () => {
    // Sign-in and sign-out are the only actions open to someone signed out.
    const OPEN = ['signInWithGoogle', 'signInWithInvite', 'signOutAction'];
    for (const file of walk('app/actions')) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/^export (?:async function (\w+)|const (\w+) = (\w+)\()/gm)) {
        const name = m[1] ?? m[2];
        if (OPEN.includes(name)) continue;
        expect(`${file} ${name}: ${m[3] ?? 'a bare function'}`).toBe(`${file} ${name}: action`);
      }
    }
  });
});
