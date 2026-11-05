import 'server-only';
import { getTableColumns } from 'drizzle-orm';
import { users } from '@/lib/db/schema';
import { balance } from '@/lib/money/balance';

// A person as the app reads them: their row, with their balance worked out
// from the rows (lib/money/balance.ts). Every read of a whole person selects
// these fields, so `user.balanceMicros` is always there.

export const userFields = { ...getTableColumns(users), balanceMicros: balance(users.id) };

export type User = typeof users.$inferSelect & { balanceMicros: number };
