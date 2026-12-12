import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'node',
          include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'static/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'ui',
          include: ['static/**/*.test.tsx'],
          environment: 'happy-dom',
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/**/testing/**'],
      thresholds: {
        'src/engine/**/*.ts': { lines: 90 },
        'src/storage/**/*.ts': { lines: 80 },
        'src/jira/**/*.ts': { lines: 80 },
        'src/lib/**/*.ts': { lines: 80 },
        'src/pipeline/**/*.ts': { lines: 80 },
      },
    },
  },
});
