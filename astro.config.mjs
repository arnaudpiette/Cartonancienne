import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import { loadEnv } from 'vite';

// Images envoyées depuis l’admin (Supabase Storage) : optimisées par Astro comme les images locales.
const env = { ...loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), 'PUBLIC_'), ...process.env };
const supabaseHost = (() => { try { return new URL(env.PUBLIC_SUPABASE_URL ?? '').hostname; } catch { return ''; } })();

export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || 'http://localhost:4321',
  output: 'server',
  adapter: vercel(),
  integrations: [sitemap({ filter: (page) => !/\/(admin|login|api|oeuf-alchimique)(\/|$)/.test(page) })],
  image: {
    service: { entrypoint: 'astro/assets/services/sharp' },
    remotePatterns: supabaseHost ? [{ protocol: 'https', hostname: supabaseHost, pathname: '/storage/v1/object/public/**' }] : [],
  }
});
