import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import { loadEnv } from 'vite';
import oeuvres from './src/content/oeuvres.json' with { type: 'json' };

// Images envoyées depuis l’admin (Supabase Storage) : optimisées par Astro comme les images locales.
const env = { ...loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), 'PUBLIC_'), ...process.env };
const supabaseHost = (() => { try { return new URL(env.PUBLIC_SUPABASE_URL ?? '').hostname; } catch { return ''; } })();

const site = process.env.PUBLIC_SITE_URL || 'http://localhost:4321';
// Fiches œuvres (pages dynamiques) ajoutées au plan du site, sans barre finale comme les URL canoniques.
const artworkPages = oeuvres.artworks.map((artwork) => new URL(`/oeuvres/${artwork.slug}`, site).href);

export default defineConfig({
  site,
  trailingSlash: 'never',
  output: 'server',
  adapter: vercel(),
  integrations: [sitemap({ filter: (page) => !/\/(admin|login|api|oeuf-alchimique)(\/|$)/.test(page), customPages: artworkPages })],
  image: {
    service: { entrypoint: 'astro/assets/services/sharp' },
    remotePatterns: supabaseHost ? [{ protocol: 'https', hostname: supabaseHost, pathname: '/storage/v1/object/public/**' }] : [],
  }
});
