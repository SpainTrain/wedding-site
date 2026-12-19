/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  // Linting is `npm run lint` (flat-config ESLint CLI, run in CI). Next's own
  // build-time lint step doesn't understand flat config (warns that the Next.js
  // plugin wasn't detected) and would just double-lint.
  eslint: { ignoreDuringBuilds: true },
  // @mui/x-date-pickers 8 ships ESM (.mjs) that imports directory paths from
  // @mui/material 5 (which has no `exports` map). Node's native ESM loader
  // can't resolve those when the packages are left external during
  // SSR/prerender (ERR_UNSUPPORTED_DIR_IMPORT). Next 15 dropped the
  // `experimental.esmExternals: false` workaround's effect here, so have
  // webpack bundle (and resolve) these packages instead.
  transpilePackages: ['@mui/x-date-pickers', '@mui/x-data-grid'],
  // Lets the Playwright smoke test build into its own directory (see
  // playwright.config.ts) without clobbering a developer's `.next`.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
}
