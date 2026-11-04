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
