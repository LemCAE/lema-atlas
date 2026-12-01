import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.LEMATLAS_TEST_PORT ?? 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('LEMATLAS_TEST_PORT 不是有效端口');
const baseURL = `http://127.0.0.1:${port}/lema-atlas/`;
const channel = process.env.LEMATLAS_TEST_BROWSER || undefined;

export default defineConfig({
  testDir: './tests',
  use: { baseURL, channel },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
