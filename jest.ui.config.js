/**
 * Jest project for UI (React Testing Library) tests. Runs in jsdom and needs
 * no Firebase emulators:  npm run test:ui
 * The default jest.config.js (node + emulators) ignores *.ui.test.tsx.
 */
module.exports = {
  testEnvironment: '<rootDir>/jest.ui.env.js',
  // jsdom defaults to the "browser" export condition, which resolves ESM-only
  // builds (firebase) that jest can't load. Use the node/CJS builds.
  testEnvironmentOptions: { customExportConditions: ['node', 'node-addons'] },
  testMatch: ['<rootDir>/src/**/*.ui.test.tsx'],
  setupFilesAfterEnv: ['<rootDir>/src/test-utils/ui-setup.ts'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        isolatedModules: true,
        tsconfig: {
          jsx: 'react-jsx',
          esModuleInterop: true,
          target: 'es2019',
          module: 'commonjs',
          moduleResolution: 'node',
          resolveJsonModule: true,
          skipLibCheck: true,
        },
      },
    ],
  },
  testTimeout: 20000,
}
