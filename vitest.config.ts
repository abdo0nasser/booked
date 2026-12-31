import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Tests read env vars directly from process.env; Vitest does not load `.env`.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`.
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
  },
});
