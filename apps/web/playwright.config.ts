import { defineConfig } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

export default defineConfig({
  testDir: './e2e',
  reporter: 'list',
  timeout: 45000,
  use: {
    baseURL: 'http://127.0.0.1:5179',
    headless: true,
    viewport: { width: 1280, height: 800 },
  },
  webServer: [
    {
      command: 'node dist/server.js',
      cwd: path.join(rootDir, 'apps/api'),
      port: 4011,
      reuseExistingServer: false,
      timeout: 60000,
      env: {
        PORT: '4011',
        APP_URL: 'http://127.0.0.1:5179',
        API_URL: 'http://127.0.0.1:4011',
        CORS_ORIGINS: 'http://127.0.0.1:5179',
      },
    },
    {
      command: 'npx vite preview --host 127.0.0.1 --port 5179 --strictPort',
      cwd: path.join(rootDir, 'apps/web'),
      port: 5179,
      reuseExistingServer: false,
      timeout: 60000,
      env: {
        VITE_PROXY_TARGET: 'http://127.0.0.1:4011',
      },
    },
  ],
});
