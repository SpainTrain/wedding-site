/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  // Lets the Playwright smoke test build into its own directory (see
  // playwright.config.ts) without clobbering a developer's `.next`.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
}
