import path from 'node:path';
import type { ViteUserConfig } from 'vitest/config';

// Shared by the three suites: unit (vitest.config.mts, in the build), database
// (vitest.db.config.mts, against blethery_test) and live (vitest.live.config.mts).
export const shared: ViteUserConfig = {
  plugins: [
    {
      // Server modules import the 'server-only' marker, which throws outside a
      // React server build; under test it is an empty module.
      name: 'server-only-is-empty',
      enforce: 'pre',
      resolveId: (id: string) => (id === 'server-only' ? '\0server-only' : null),
      load: (id: string) => (id === '\0server-only' ? 'export {};' : null),
    },
  ],
  resolve: { alias: { '@': path.resolve(__dirname, './') } },
};
