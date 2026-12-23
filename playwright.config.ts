import { defineConfig } from '@playwright/test'

/**
 * Runs against the production build, in a browser that is already installed.
 * Set E2E_CHANNEL=chrome to use Chrome instead of Edge. Every test gets its own empty browser profile, so its own database.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 9,
  timeout: 60_000,
  expect: { timeout: 20_000 },
  reporter: 'list',
  use: { actionTimeout: 20_000, baseURL: 'http://localhost:4173', channel: process.env.E2E_CHANNEL ?? 'msedge', viewport: { width: 390, height: 844 }, screenshot: 'only-on-failure' },
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 120_000 },
})
