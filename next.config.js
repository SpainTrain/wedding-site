/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  // @mui/x-date-pickers 8 ships ESM (.mjs) that imports directory paths from
  // @mui/material 5 (which has no `exports` map). Node's native ESM loader
  // can't resolve those during SSR/prerender, so have Next use the CJS builds.
  experimental: { esmExternals: false },
  // Lets the Playwright smoke test build into its own directory (see
  // playwright.config.ts) without clobbering a developer's `.next`.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
}
