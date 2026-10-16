import { describe, expect, it } from 'vitest';
import { toSegments } from '@/lib/talk/segments';

const w = (surface: string, lemma = surface) => ({ surface, lemma, reading: '' });

describe('toSegments', () => {
  it('rebuilds the line exactly and makes only the named words tappable', () => {
    const line = "Ah, les réunions longues, c'est fatigant !";
    const { segments, missed } = toSegments(line, [w('réunions', 'réunion'), w('fatigant')]);
    expect(segments.map((s) => s.t).join('')).toBe(line);
    expect(segments.filter((s) => s.w).map((s) => s.w!.lemma)).toEqual(['réunion', 'fatigant']);
    expect(missed).toBe(0);
  });

  it('finds words in a script without spaces, in order, including repeats', () => {
    const line = '老板一直抱怨项目，项目很难。';
    const { segments } = toSegments(line, [w('老板'), w('抱怨'), w('项目'), w('项目')]);
    expect(segments.map((s) => s.t).join('')).toBe(line);
    expect(segments.filter((s) => s.w).length).toBe(4);
  });

  it('drops a word it cannot find instead of tapping the wrong text', () => {
    const { segments, missed } = toSegments('Tu es fatigué ?', [w('fatiguée'), w('es')]);
    expect(missed).toBe(1);
    expect(segments.map((s) => s.t).join('')).toBe('Tu es fatigué ?');
  });
});
