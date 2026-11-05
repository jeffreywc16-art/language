import type { Marks, Segment } from '@/lib/db/schema';
import type { Feeling } from '@/lib/talk/feelings';

export type Line = {
  key: string;
  role: 'user' | 'partner';
  text: string;
  segments?: Segment[] | null;
  recast?: string | null;
  recastSegments?: Segment[] | null;
  /** Words that pair across the turn (lib/talk/marks.ts). */
  marks?: Marks | null;
  /** A partner line's feeling, as the dragon beside it shows it. */
  feeling?: Feeling;
  pending?: boolean;
  failed?: 'heard' | 'reply';
  keptId?: string;
};

export type Conv = { id: string; language: string };
