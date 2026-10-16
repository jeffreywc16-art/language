import { describe, expect, it } from 'vitest';
import { readySentences } from '@/components/audio/sentences';

describe('readySentences', () => {
  it('voices finished sentences while the reply is still being written', () => {
    const partial = 'Ah, je comprends tout à fait. Tu as pu te repo';
    const r = readySentences(partial, 0, '.!?…', false);
    expect(r.pieces).toEqual(['Ah, je comprends tout à fait.']);
    const rest = readySentences(partial + 'ser un peu ?', r.upTo, '.!?…', true);
    expect(rest.pieces).toEqual(['Tu as pu te reposer un peu ?']);
  });

  it('cuts Chinese on its own full stops', () => {
    const r = readySentences(
      '听起来今天真辛苦啊！老板一直抱怨项目，你肯定很有压力。你们',
      0,
      '。！？…!?',
      false,
    );
    expect(r.pieces.length).toBe(1);
  });
});
