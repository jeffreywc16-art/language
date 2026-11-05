import { describe, expect, it } from 'vitest';
import { groupWords, marksFor, paint } from '@/lib/talk/marks';

// A wrong mark lines the wrong word with total confidence, so these hold the
// finding and the cutting.

const lines = {
  said: '我很 miss 小时候那种 carefree 的感觉, I miss it',
  recast: '我很想念小时候那种无忧无虑的感觉',
  reply: '那种无忧无虑的日子，我也很想念。',
};
const at = (line: string, m: { at: number; len: number }) => line.slice(m.at, m.at + m.len);

describe('marksFor', () => {
  it('lines every place a pair sits and groups it with its partners', () => {
    const m = marksFor(
      [
        { theirs: 'miss', recast: '想念', reply: '想念' },
        { theirs: 'carefree', recast: '无忧无虑', reply: '无忧无虑' },
      ],
      lines,
    );
    expect(m.said!.map((x) => at(lines.said, x))).toEqual(['miss', 'carefree', 'miss']);
    expect(m.reply!.map((x) => x.g)).toEqual([1, 0]);
    expect(groupWords(lines, m, 0)).toEqual(['miss', '想念']);
  });

  it('never lines a word inside another, and drops a group with nothing to pair', () => {
    const text = { said: 'missing you, I miss you', recast: '想你', reply: '' };
    const m = marksFor(
      [
        { theirs: 'miss', recast: '想', reply: '' },
        { theirs: 'you', recast: '', reply: '' },
      ],
      text,
    );
    expect(m.said!.map((x) => x.at)).toEqual([15]);
    expect(m.said!.every((x) => x.g === 0)).toBe(true);
  });
});

describe('paint', () => {
  it('cuts a piece of a line at its marks, the pieces rebuilding it exactly', () => {
    const text = 'la nourriture était très bonne';
    const pieces = paint(text, 10, [{ at: 30, len: 10, g: 2 }]);
    expect(pieces.map((p) => p.t).join('')).toBe(text);
    expect(pieces.find((p) => p.g === 2)).toMatchObject({ t: 'très bonne', at: 30 });
  });
});
