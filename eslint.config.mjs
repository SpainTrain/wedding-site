import { FlatCompat } from '@eslint/eslintrc'
import js from '@eslint/js'
import prettierConfig from 'eslint-config-prettier'
import prettierPlugin from 'eslint-plugin-prettier'
import tseslint from 'typescript-eslint'

// eslint-config-next 15.5 only ships a legacy (eslintrc) config, so load it
// through FlatCompat. Next 16 ships a native flat config; drop this then.
const compat = new FlatCompat({ baseDirectory: import.meta.dirname })

export default tseslint.config(
  {
    ignores: [
      '.next*/**', // build output (incl. .next-smoke from test:smoke)
      'coverage/**',
      'functions/**', // has its own eslint.config.mjs
      'next-env.d.ts',
      'node_modules/**',
    ],
  },
  // ESLint 9 warns on unused disable directives by default; ESLint 8 didn't.
  { linterOptions: { reportUnusedDisableDirectives: 'off' } },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      ...compat.extends('plugin:import/typescript', 'next/core-web-vitals'),
      tseslint.configs.recommendedTypeChecked,
      prettierConfig,
    ],
    languageOptions: {
      parserOptions: { project: ['tsconfig.json'] },
    },
    plugins: { prettier: prettierPlugin },
    rules: {
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      'react/jsx-curly-brace-presence': [
        'error',
        { props: 'never', children: 'always' },
      ],
      'prettier/prettier': 'error',
    },
  }
)
