import js from '@eslint/js'
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import prettierConfig from 'eslint-config-prettier'
import prettierPlugin from 'eslint-plugin-prettier'
import tseslint from 'typescript-eslint'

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
      ...nextCoreWebVitals,
      tseslint.configs.recommendedTypeChecked,
      prettierConfig,
    ],
    languageOptions: {
      parserOptions: { project: ['tsconfig.json'] },
    },
    plugins: { prettier: prettierPlugin },
    rules: {
      // eslint-plugin-react-hooks 7 (via eslint-config-next 16) adds React
      // Compiler rules as errors. Existing code trips two of them; rewriting
      // those hooks is out of scope for the Next upgrade, so they stay warnings
      // (counts at upgrade time):
      //  - set-state-in-effect (9): router-query -> doc-ref state in
      //    pages/{guest,admin/guest}/[guestId].tsx, pages/guest/index.tsx,
      //    useTabQsNav.ts, and the hydration `mounted` flag in ClientDataGrid.
      //  - refs (1): reading buttonRef.current during render for the Menu
      //    anchor in GridToolbarGroupingSelector.tsx.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      'react/jsx-curly-brace-presence': [
        'error',
        { props: 'never', children: 'always' },
      ],
      'prettier/prettier': 'error',
    },
  }
)
