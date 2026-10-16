import { defineConfig } from 'vitest/config';
import { shared } from './vitest.shared';

// Unit tests: pure logic only, no database or network (runs in the Vercel build).
export default defineConfig({
  ...shared,
  test: { environment: 'node', include: ['tests/*.test.ts'] },
});
