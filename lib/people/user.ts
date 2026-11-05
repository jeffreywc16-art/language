import 'server-only';
import { getTableColumns } from 'drizzle-orm';
import { users } from '@/lib/db/schema';
import { balance } from '@/lib/money/balance';

// A person as the app reads them: their row, with their balance worked out
// from the rows (lib/money/balance.ts) in place of the superseded stored copy.
// Every read of a whole person selects these fields, so `user.balanceMicros`
// is always the worked-out one.

const columns = Object.fromEntries(
  Object.entries(getTableColumns(users)).filter(([key]) => key !== 'supersededBalanceMicros'),
) as Omit<ReturnType<typeof getTableColumns<typeof users>>, 'supersededBalanceMicros'>;

export const userFields = { ...columns, balanceMicros: balance(users.id) };

export type User = Omit<typeof users.$inferSelect, 'supersededBalanceMicros'> & {
  balanceMicros: number;
};
