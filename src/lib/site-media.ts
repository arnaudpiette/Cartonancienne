import type { ImageMetadata } from 'astro';
import { mediaSlotMap, type DefaultMedia, type MediaSlot } from '../data/media-slots';

const localAssets = import.meta.glob<{ default: ImageMetadata }>(
  ['../assets/pictos/*.{png,webp}', '../assets/editorial/**/*.{png,jpg,jpeg,webp}', '../assets/originals/*.{png,jpg,jpeg,webp}'],
  { eager: true },
);

const assetByKey = new Map(Object.entries(localAssets).map(([path, module]) => [path.replace('../assets/', ''), module.default]));

export const MEDIA_BUCKET = 'site-media';

export function localAsset(key: string | null | undefined): ImageMetadata | undefined {
  return key ? assetByKey.get(key) : undefined;
}

export function localAssetKeys() {
  return [...assetByKey.keys()].sort();
}

export interface MediaRow {
  id: string;
  slot: string;
  position: number;
  asset_key: string | null;
  storage_path: string | null;
  title: string;
  caption: string;
  alt: string;
  link_url: string | null;
  published: boolean;
  width: number | null;
  height: number | null;
}

export interface MediaItem {
  id?: string;
  /** Image du dépôt (optimisée par Astro). */
  image?: ImageMetadata;
  /** Image envoyée depuis l’admin (Supabase Storage, déjà en WebP). */
  url?: string;
  width?: number;
  height?: number;
  title: string;
  caption: string;
  alt: string;
  link?: string;
}

export function publicMediaUrl(path: string) {
  const base = import.meta.env.PUBLIC_SUPABASE_URL;
  return base ? `${base}/storage/v1/object/public/${MEDIA_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}` : '';
}

function fromDefault(item: DefaultMedia): MediaItem | null {
  const image = localAsset(item.asset);
  if (!image) {
    if (import.meta.env.DEV) console.warn(`[site-media] image par défaut introuvable : ${item.asset}`);
    return null;
  }
  return { image, title: item.title ?? '', caption: item.caption ?? '', alt: item.alt ?? item.title ?? '', link: item.link };
}

export function fromRow(row: MediaRow): MediaItem | null {
  const image = localAsset(row.asset_key);
  const url = row.storage_path ? publicMediaUrl(row.storage_path) : undefined;
  if (!image && !url) return null;
  return {
    id: row.id, image, url, width: row.width ?? undefined, height: row.height ?? undefined,
    title: row.title, caption: row.caption, alt: row.alt || row.title, link: row.link_url || undefined,
  };
}

export function slotDefaults(slot: MediaSlot): MediaItem[] {
  return slot.defaults.map(fromDefault).filter((item): item is MediaItem => item !== null);
}

/**
 * Images d’un emplacement : la liste enregistrée par Séverine si elle existe
 * (même si toutes les images y sont masquées), sinon les images par défaut.
 */
export function resolveSlot(key: string, rows: MediaRow[] | null | undefined): MediaItem[] {
  const slot = mediaSlotMap.get(key);
  if (!slot) throw new Error(`Emplacement d’image inconnu : ${key}`);
  const saved = (rows ?? []).filter((row) => row.slot === key);
  if (!saved.length) return slotDefaults(slot);
  const items = saved.filter((row) => row.published).sort((a, b) => a.position - b.position).map(fromRow).filter((item): item is MediaItem => item !== null);
  return slot.kind === 'gallery' ? items : items.slice(0, 1);
}

/** Image du dépôt présentée comme un élément de média (pages d’administration). */
export function assetItem(key: string): MediaItem | undefined {
  const image = localAsset(key);
  return image ? { image, title: '', caption: '', alt: '' } : undefined;
}
