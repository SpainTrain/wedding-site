/** @type {import('ts-jest/dist/types').InitialOptionsTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testPathIgnorePatterns: [".d.ts", ".js", "/test-smoke/", "/functions/", "/test-e2e/"],
  globals: {
    'ts-jest': {
      // tsconfig has `jsx: preserve` (Next.js); tests that import .tsx need it compiled.
      tsconfig: { jsx: 'react-jsx', esModuleInterop: true },
    },
  },
};
