import type { APIRoute } from 'astro';
import { contentDefaults, contentFromForm, isContentPage, mergeContent } from '../../../lib/site-content';
import { isAdmin, supabaseServer } from '../../../lib/supabase';

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  if (!await isAdmin(cookies, request)) return new Response('Forbidden', { status: 403 });
  const client = supabaseServer(cookies, request);
  if (!client) return new Response('Supabase not configured', { status: 503 });
  const form = await request.formData();
  const page = form.get('page');
  if (!isContentPage(page)) return new Response('Page inconnue', { status: 400 });
  const back = `/admin/textes?page=${page}`;

  if (form.get('intent') === 'reset') {
    const { error } = await client.from('site_content').delete().eq('page', page);
    return error ? redirect(`${back}&error=reset`) : redirect(`${back}&reset=1`);
  }

  const data = mergeContent(contentDefaults[page], contentFromForm(page, form));
  if (JSON.stringify(data).length > 200_000) return redirect(`${back}&error=size`);
  const { data: { user } } = await client.auth.getUser();
  const { error } = await client.from('site_content').upsert({ page, data, updated_at: new Date().toISOString(), updated_by: user?.id ?? null });
  return error ? redirect(`${back}&error=save`) : redirect(`${back}&saved=1`);
};
