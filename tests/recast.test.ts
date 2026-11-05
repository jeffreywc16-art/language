import { describe, expect, it } from 'vitest';
import { realRecast } from '@/lib/talk/recast';

// A wrong recast is shown as "how a native speaker would say it", so these
// hold what is dropped and what is kept (real answers, 2026-11-05).

const said = '我上个周末去了 Austin Film Festival，看了好多 indie movies，特别 inspiring。';
const reply = '哇，听起来超棒啊！indie movies 就是独立电影，对吧？你看了哪些电影特别打动你？';

describe('realRecast', () => {
  it('keeps a recast, of mixed speech or of English', () => {
    const recast = '我上个周末去了奥斯汀电影节，看了好多独立电影，特别有启发。';
    expect(realRecast(recast, said, reply)).toBe(recast);
    const fromEnglish = '我今天很累，因为工作太多了。';
    expect(
      realRecast(
        fromEnglish,
        "I'm so tired today, too much work.",
        '哎呀，工作太多真的会很累。你今天做了什么？',
      ),
    ).toBe(fromEnglish);
  });

  it('drops the reply given back as a recast, and their own words again', () => {
    expect(
      realRecast(
        '哇，听起来超棒啊！独立电影就是独立电影，对吧？你看了哪些电影特别打动你？',
        said,
        reply,
      ),
    ).toBe('');
    expect(
      realRecast('我今天去公园散步了 天气特别好', '我今天去公园散步了，天气特别好。', '真好！'),
    ).toBe('');
  });
});
