import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const bannedEverywhere = {
  'no-eval': 'error',
  'no-implied-eval': 'error',
  'no-new-func': 'error',
  '@typescript-eslint/no-explicit-any': 'error',
};

export default tseslint.config(
  { ignores: ['node_modules/', 'coverage/', '**/dist/', '.forge/', 'spike-out/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { rules: bannedEverywhere },
  {
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@forge/*'], message: 'Engine must stay pure: no Forge imports.' },
            { group: ['node:*'], message: 'Engine must stay pure: no Node built-ins.' },
          ],
          paths: ['fs', 'crypto', 'http', 'https', 'child_process', 'net'].map((name) => ({
            name,
            message: 'Engine must stay pure: no I/O.',
          })),
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Engine must stay pure: no network.' },
        { name: 'Date', message: 'Engine must stay pure: no clock.' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Engine must stay pure: no randomness.' },
      ],
    },
  },
);
