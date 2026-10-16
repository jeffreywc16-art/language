import { defineConfig } from 'vitest/config';
import { shared } from './vitest.shared';

// Live checks against the real providers: slow, cost a little, never in the
// build. `npm run check:languages`.
export default defineConfig({
  ...shared,
  test: {
    environment: 'node',
    include: ['tests/live/**/*.test.ts'],
    testTimeout: 180_000,
    maxConcurrency: 4,
  },
});
