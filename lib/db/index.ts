import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { CLIENT_OPTIONS } from './unreached';
import * as schema from './schema';

// A database that can't be reached says so in seconds (lib/db/unreached.ts).
const client = postgres(process.env.DATABASE_URL!, { ...CLIENT_OPTIONS, prepare: false });

export const db = drizzle(client, { schema });
export type Db = typeof db;
/** A transaction handle; accepted wherever `db` is, so helpers compose inside one. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
