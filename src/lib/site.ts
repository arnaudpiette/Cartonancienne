import type { AstroCookies } from 'astro';
import { buildContent, type SiteContent } from './site-content';
import { resolveSlot, type MediaItem, type MediaRow } from './site-media';
import { supabaseServer } from './supabase';

export interface SiteData {
  content: SiteContent;
  mediaRows: MediaRow[];
  /** Toutes les images publiées d’un emplacement, dans l’ordre choisi. */
  media: (slot: string) => MediaItem[];
  /** Première image publiée d’un emplacement (pictos, photos uniques). */
  first: (slot: string) => MediaItem | undefined;
}

let warned = false;

async function loadSite(cookies: AstroCookies, request: Request): Promise<SiteData> {
  const client = supabaseServer(cookies, request);
  let contentRows: { page: string; data: unknown }[] = [];
  let mediaRows: MediaRow[] = [];
  if (client) {
    const [content, media] = await Promise.all([
      client.from('site_content').select('page,data'),
      client.from('site_media').select('id,slot,position,asset_key,storage_path,title,caption,alt,link_url,published,width,height').order('position'),
    ]);
    if (!content.error) contentRows = content.data ?? [];
    if (!media.error) mediaRows = (media.data ?? []) as MediaRow[];
    if ((content.error || media.error) && !warned) {
      warned = true;
      console.warn('[site] contenus éditables indisponibles, valeurs par défaut utilisées :', content.error?.message ?? media.error?.message);
    }
  }
  const cache = new Map<string, MediaItem[]>();
  const media = (slot: string) => {
    if (!cache.has(slot)) cache.set(slot, resolveSlot(slot, mediaRows));
    return cache.get(slot)!;
  };
  return { content: buildContent(contentRows), mediaRows, media, first: (slot) => media(slot)[0] };
}

/** Données éditables du site, chargées une seule fois par requête. */
export function getSite(astro: { locals: App.Locals; cookies: AstroCookies; request: Request }) {
  astro.locals.sitePromise ??= loadSite(astro.cookies, astro.request);
  return astro.locals.sitePromise;
}
