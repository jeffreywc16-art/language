// Applies drizzle/*.sql (made by `npm run db:generate`, read before it ships)
// to the database: production's on a production deploy (vercel.json), and
// .env.local's (blethery_test, which staging also reads) when run by hand.
// Safe to run again: drizzle records what it has applied and skips it.
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

// .env.local locally; on Vercel the variables are already in the environment.
try {
  process.loadEnvFile('.env.local');
} catch {
  // no local file
}

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}
const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
await migrate(drizzle(client), { migrationsFolder: './drizzle' });
await client.end();
console.log('migrations applied');
