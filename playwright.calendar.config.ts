import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base, testMatch: '**/calendar.spec.ts', workers: 1,
  use: { ...base.use, baseURL: 'http://127.0.0.1:4324' },
  webServer: [
    { command: 'node tests/support/stub-supabase.mjs', url: 'http://127.0.0.1:55434/health', reuseExistingServer: false },
    { command: 'npm run dev -- --host 127.0.0.1 --port 4324 --ignore-lock', url: 'http://127.0.0.1:4324/contact', reuseExistingServer: false,
      env: { ASTRO_TELEMETRY_DISABLED: '1', PUBLIC_SITE_URL: 'http://127.0.0.1:4324', PUBLIC_SUPABASE_URL: 'http://127.0.0.1:55434', PUBLIC_SUPABASE_ANON_KEY: 'local-test-placeholder', PRIVATE_RESEND_API_KEY: '', PRIVATE_ADMIN_EMAIL: 'admin@example.test', PRIVATE_BOOKING_MAIL_MODE: 'simulation' },
    },
  ],
});
