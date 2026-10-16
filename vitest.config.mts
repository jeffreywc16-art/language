import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  plugins: [
    {
      // Server modules under test import the 'server-only' marker, which
      // throws outside a React server build; here it is an empty module.
      name: 'server-only-is-empty',
      enforce: 'pre',
      resolveId: (id) => (id === 'server-only' ? '\0server-only' : null),
      load: (id) => (id === '\0server-only' ? 'export {};' : null),
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
  test: {
    environment: 'node',
    // Other branches checked out under .claude/worktrees carry their own tests.
    exclude: ['**/node_modules/**', '**/dist/**', '**/.next/**', '.claude/**'],
  },
});
