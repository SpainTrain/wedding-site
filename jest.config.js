/** @type {import('ts-jest/dist/types').InitialOptionsTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  // *.ui.test.tsx run in jsdom via jest.ui.config.js (npm run test:ui)
  testPathIgnorePatterns: [".d.ts", ".js", "/test-smoke/", "/functions/", "\.ui\.test\.tsx$", "/test-e2e/"],
  globals: {
    'ts-jest': {
      // tsconfig has `jsx: preserve` (Next.js); tests that import .tsx need it compiled.
      tsconfig: { jsx: 'react-jsx', esModuleInterop: true },
    },
  },
};
