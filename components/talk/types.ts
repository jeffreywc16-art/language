import type { Segment } from '@/lib/db/schema';

export type Line = {
  key: string;
  role: 'user' | 'partner';
  text: string;
  segments?: Segment[] | null;
  recast?: string | null;
  recastSegments?: Segment[] | null;
  pending?: boolean;
  failed?: 'heard' | 'reply';
  keptId?: string;
};

export type Conv = { id: string; language: string };

/** Why basic mode is resting: their own day's limit, or everyone's budget for today. */
export type Resting = 'your-day' | 'everyone';
