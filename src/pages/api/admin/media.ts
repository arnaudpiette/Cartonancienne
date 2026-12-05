import type { APIRoute } from 'astro';
import { mediaSlotMap } from '../../../data/media-slots';
import { processPhoto, processPicto } from '../../../lib/media-processing';
import { MEDIA_BUCKET } from '../../../lib/site-media';
import { isAdmin, supabaseServer } from '../../../lib/supabase';

const MAX_FILES = 20;
const MAX_BYTES = 15 * 1024 * 1024;
const text = (value: FormDataEntryValue | null, max: number) => String(value ?? '').trim().slice(0, max);
const safeLink = (value: string) => (/^(https?:\/\/|\/|mailto:)/.test(value) ? value.slice(0, 800) : null);

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  if (!await isAdmin(cookies, request)) return new Response('Forbidden', { status: 403 });
  const client = supabaseServer(cookies, request);
  if (!client) return new Response('Supabase not configured', { status: 503 });
  const form = await request.formData();
  const slotKey = String(form.get('slot') ?? '');
  const slot = mediaSlotMap.get(slotKey);
  if (!slot) return new Response('Emplacement inconnu', { status: 400 });
  const back = (query: string) => redirect(`/admin/medias?slot=${encodeURIComponent(slot.key)}&${query}`);
  const intent = String(form.get('intent') ?? '');

  const { data: existing, error: loadError } = await client.from('site_media').select('id,position,storage_path').eq('slot', slot.key).order('position');
  if (loadError) return back('error=load');

  // Première modification : la liste par défaut est recopiée pour pouvoir être réordonnée.
  async function ensureSeeded() {
    if (existing?.length) return true;
    const rows = slot!.defaults.map((item, position) => ({
      slot: slot!.key, position, asset_key: item.asset, title: item.title ?? '', caption: item.caption ?? '', alt: item.alt ?? item.title ?? '', link_url: item.link ?? null,
    }));
    const { data, error } = await client!.from('site_media').insert(rows).select('id,position,storage_path');
    if (error) return false;
    existing!.push(...(data ?? []));
    return true;
  }

  if (intent === 'reset') {
    const uploaded = (existing ?? []).map((row) => row.storage_path).filter((path): path is string => !!path);
    const { error } = await client.from('site_media').delete().eq('slot', slot.key);
    if (error) return back('error=reset');
    if (uploaded.length) await client.storage.from(MEDIA_BUCKET).remove(uploaded);
    return back('reset=1');
  }

  if (intent === 'customize') return (await ensureSeeded()) ? back('saved=1') : back('error=save');

  if (intent === 'save') {
    const order = String(form.get('order') ?? '').split(',').filter(Boolean);
    const known = new Map((existing ?? []).map((row) => [row.id, row]));
    for (const [position, id] of order.entries()) {
      if (!known.has(id)) continue;
      const { error } = await client.from('site_media').update({
        position,
        title: text(form.get(`title:${id}`), 300),
        caption: text(form.get(`caption:${id}`), 600),
        alt: text(form.get(`alt:${id}`), 600),
        link_url: safeLink(text(form.get(`link:${id}`), 800)),
        published: form.get(`published:${id}`) === 'on',
        updated_at: new Date().toISOString(),
      }).eq('id', id).eq('slot', slot.key);
      if (error) return back('error=save');
    }
    const remove = String(form.get('delete') ?? '');
    if (remove && known.has(remove)) {
      const { error } = await client.from('site_media').delete().eq('id', remove).eq('slot', slot.key);
      if (error) return back('error=delete');
      const path = known.get(remove)?.storage_path;
      if (path) await client.storage.from(MEDIA_BUCKET).remove([path]);
      return back('deleted=1');
    }
    return back('saved=1');
  }

  if (intent === 'upload') {
    const files = form.getAll('files').filter((value): value is File => value instanceof File && value.size > 0);
    if (!files.length) return back('error=nofile');
    if (files.length > MAX_FILES || files.some((file) => file.size > MAX_BYTES)) return back('error=toolarge');
    if (!await ensureSeeded()) return back('error=save');
    const asPicto = form.get('picto') === 'on';
    const atTop = slot.kind !== 'gallery' || form.get('placement') === 'top';
    const positions = (existing ?? []).map((row) => row.position);
    let top = Math.min(0, ...positions) - files.length;
    let bottom = Math.max(-1, ...positions) + 1;
    for (const file of files) {
      let processed;
      try {
        const input = Buffer.from(await file.arrayBuffer());
        processed = asPicto ? await processPicto(input) : await processPhoto(input);
      } catch {
        return back('error=format');
      }
      const path = `${slot.key}/${crypto.randomUUID()}.webp`;
      const upload = await client.storage.from(MEDIA_BUCKET).upload(path, processed.buffer, { contentType: 'image/webp', upsert: false });
      if (upload.error) return back('error=upload');
      const title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 300);
      const { error } = await client.from('site_media').insert({
        slot: slot.key, position: atTop ? top++ : bottom++, storage_path: path, width: processed.width, height: processed.height,
        title: slot.fields?.includes('title') ? title : '', alt: title,
      });
      if (error) {
        await client.storage.from(MEDIA_BUCKET).remove([path]);
        return back('error=save');
      }
    }
    return back('uploaded=1');
  }

  return new Response('Action inconnue', { status: 400 });
};
