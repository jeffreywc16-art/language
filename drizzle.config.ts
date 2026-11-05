import { defineConfig } from 'drizzle-kit';

// Generates drizzle/*.sql from the schema (`npm run db:generate`); tables
// change only by applying those files (`npm run db:migrate`), never by
// drizzle-kit pushing a guess, so this config holds no database.
export default defineConfig({
  schema: './lib/db/schema/index.ts',
  out: './drizzle',
  dialect: 'postgresql',
});
