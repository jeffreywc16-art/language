// The feelings the dragon can show (components/ui/Dragon.tsx faces), named by
// the partner each turn (lib/talk/partner.ts). Kept apart from the partner so
// the screen can read them without reaching the server's code.

export const FEELINGS = ['calm', 'happy', 'excited', 'sad', 'surprised', 'cross'] as const;
export type Feeling = (typeof FEELINGS)[number];

/** A stored feeling as the screen can show it: anything unknown is calm. */
export function feelingOf(stored: unknown): Feeling {
  return FEELINGS.includes(stored as Feeling) ? (stored as Feeling) : 'calm';
}
