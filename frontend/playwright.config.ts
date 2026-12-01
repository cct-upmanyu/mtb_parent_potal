import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4801',
    browserName: 'chromium',
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4801',
    url: 'http://127.0.0.1:4801',
    reuseExistingServer: false,
    timeout: 120_000,
    env: { VITE_USE_MOCK: 'true', VITE_GUIDE_PHOTOS_NEED_APPROVAL: 'false' },
  },
})
