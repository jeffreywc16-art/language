import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

// Who may import whom (CLAUDE.md, "One way per job"). lib is the bottom
// layer: it never imports the app or its components. Only lib reaches the
// database; the app and components ask a lib function. A type may come from
// anywhere: it is gone by the time anything runs.
const UP = [
  {
    group: ['@/app/*', '@/components/*'],
    message: 'lib is the bottom layer: it never imports the app or its components.',
  },
];
const LIB_ONLY = [
  {
    // Exactly these: lib/db/schema (shapes and types) is for everyone.
    regex: '^(@/lib/db|drizzle-orm|postgres)$',
    allowTypeImports: true,
    message: 'Only lib/ talks to the database. Ask a lib function.',
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Other branches checked out as worktrees are not this branch's code.
    '.claude/**',
  ]),
  {
    files: ['lib/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: UP }] },
  },
  {
    files: ['app/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}', 'auth.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: LIB_ONLY }] },
  },
]);

export default eslintConfig;
