import { defineConfig, devices } from '@playwright/test';

const DEMO_URL = 'http://localhost:4173/MotoDesk/';
const SERVER_URL = 'http://localhost:4100/';

/**
 * Sprawdza obie wersje po zbudowaniu: demo w podkatalogu jak na GitHub Pages
 * i prawdziwy serwer w trybie produkcyjnym. E2E=demo lub E2E=server uruchamia tylko jedną,
 * więc można je puścić równolegle.
 */
const targets = {
  demo: {
    project: { name: 'demo', testMatch: 'demo.spec.ts', use: { baseURL: DEMO_URL } },
    webServer: { command: 'npm run preview:demo', url: DEMO_URL, env: { BASE_PATH: '/MotoDesk/' }, timeout: 120_000 }
  },
  server: {
    project: { name: 'server', testMatch: 'server.spec.ts', use: { baseURL: SERVER_URL } },
    webServer: {
      command: 'npm run build && npm start',
      url: `${SERVER_URL}api/health`,
      timeout: 120_000,
      env: {
        NODE_ENV: 'production',
        PORT: '4100',
        HOST: '127.0.0.1',
        DATABASE_PATH: ':memory:',
        MONGODB_URI: '',
        BACKUP_DISABLED: 'true',
        JWT_SECRET: 'tylko-do-testow-e2e-0123456789abcdef',
        SETUP_TOKEN: 'klucz-e2e'
      }
    }
  }
};

const only = process.env.E2E;
const selected = only === 'demo' || only === 'server' ? [targets[only]] : Object.values(targets);

export default defineConfig({
  testDir: 'e2e',
  outputDir: `test-results/${only ?? 'all'}`,
  workers: 1,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], locale: 'pl-PL', trace: 'retain-on-failure' },
  projects: selected.map(t => t.project),
  webServer: selected.map(t => t.webServer)
});
