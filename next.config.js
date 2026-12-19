/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  // @mui/x-date-pickers 8 ships ESM (.mjs) that imports directory paths from
  // @mui/material 5 (which has no `exports` map). Node's native ESM loader
  // can't resolve those when the packages are left external during
  // SSR/prerender (ERR_UNSUPPORTED_DIR_IMPORT). Next dropped the
  // `experimental.esmExternals: false` workaround's effect, so have the
  // bundler (Turbopack) bundle and resolve these packages instead.
  transpilePackages: ['@mui/x-date-pickers', '@mui/x-data-grid'],
  // Lets the Playwright smoke test build into its own directory (see
  // playwright.config.ts) without clobbering a developer's `.next`.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
}
