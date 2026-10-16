/**
 * Cuts a reply that is still being written into sentences the voice can say
 * now (pure, tested; ported from Echo). Returns the new sentences and how far
 * the text has been used. A piece must be long enough not to leave a gap while
 * the next one is fetched.
 */
export function readySentences(
  text: string,
  from: number,
  ends: string,
  final: boolean,
): { pieces: string[]; upTo: number } {
  const pieces: string[] = [];
  let start = from;
  let i = from;
  const min = 12;
  while (i < text.length) {
    if (ends.includes(text[i])) {
      // Swallow trailing closers and spaces.
      let j = i + 1;
      while (j < text.length && /[\s"'»”」』)\]]/.test(text[j])) j++;
      if (j - start >= min && (j < text.length || final)) {
        pieces.push(text.slice(start, j).trim());
        start = j;
      }
      i = j;
    } else i++;
  }
  if (final && start < text.length && text.slice(start).trim()) {
    pieces.push(text.slice(start).trim());
    start = text.length;
  }
  return { pieces, upTo: start };
}
