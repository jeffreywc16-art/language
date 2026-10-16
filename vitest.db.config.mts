import { defineConfig } from 'vitest/config';
import { shared } from './vitest.shared';

// Database tests against blethery_test (.env.test), one file at a time since
// they share the database. `npm run test:db`.
export default defineConfig({
  ...shared,
  test: {
    environment: 'node',
    include: ['tests/db/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 60_000,
  },
});
