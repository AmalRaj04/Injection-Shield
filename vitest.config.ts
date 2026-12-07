import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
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
