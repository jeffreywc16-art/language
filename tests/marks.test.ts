import { describe, expect, it } from 'vitest';
import { marksFor, paint, pairsOf } from '@/lib/talk/marks';

// A wrong mark colours the wrong word with total confidence, so these hold
// the finding and the cutting.

const lines = {
  said: '我很 miss 小时候那种 carefree 的感觉',
  recast: '我很想念小时候那种无忧无虑的感觉',
  reply: '那种无忧无虑的日子，我也很想念。',
};

describe('marksFor', () => {
  it('finds each match in each line and pairs them by group', () => {
    const m = marksFor(
      [
        { theirs: 'miss', recast: '想念', reply: '想念' },
        { theirs: 'carefree', recast: '无忧无虑', reply: '无忧无虑' },
      ],
      lines,
    );
    expect(m.said!.map((x) => lines.said.slice(x.at, x.at + x.len))).toEqual(['miss', 'carefree']);
    expect(pairsOf(lines, m.said!, m.recast!)).toEqual([
      { g: 0, theirs: 'miss', recast: '想念' },
      { g: 1, theirs: 'carefree', recast: '无忧无虑' },
    ]);
    expect(m.reply!.map((x) => x.g)).toEqual([1, 0]);
  });

  it('drops a match it can only place once, and keeps the colours in order', () => {
    const m = marksFor(
      [
        { theirs: 'carefree', recast: '怀旧', reply: '' },
        { theirs: 'miss', recast: '想念', reply: '' },
      ],
      lines,
    );
    expect(m.said!.map((x) => x.g)).toEqual([0]);
    expect(lines.said.slice(m.said![0].at, m.said![0].at + m.said![0].len)).toBe('miss');
  });
});

describe('paint', () => {
  it('cuts a piece of a line at its marks, the pieces rebuilding it exactly', () => {
    const text = 'la nourriture était très bonne';
    const pieces = paint(text, 10, [{ at: 30, len: 10, g: 2 }]);
    expect(pieces.map((p) => p.t).join('')).toBe(text);
    expect(pieces.find((p) => p.g === 2)!.t).toBe('très bonne');
  });
});
