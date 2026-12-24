import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['dist', 'dist-public', 'node_modules', 'archive', 'tools', 'apps/*/{build,bin,obj}'],
  },
  ...tseslint.configs.strict,
  reactHooks.configs.flat.recommended,
  {
    // Plan rule 1: core stays free of browser code and of the other modules.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'navigator',
        'localStorage',
        'setTimeout',
        'setInterval',
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            '**/audio/**',
            '**/scene/**',
            '**/ui/**',
            '**/data/**',
            '**/pip/**',
            '**/checkins/**',
          ],
        },
      ],
    },
  },
);
