import type { APIRoute } from 'astro';
import { contactReturns, deliverContactMessage, looksAutomated, validateContactMessage } from '../../lib/contact-message';
import { getSite } from '../../lib/site';

export const POST: APIRoute = async (context) => {
  const { request, redirect } = context;
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return new Response('Origine refusée', { status: 403 });
  let form: FormData;
  try { form = await request.formData(); } catch { return new Response('Formulaire invalide', { status: 400 }); }
  const back = String(form.get('back') ?? '/contact');
  const target = contactReturns[back] ?? contactReturns['/contact'];
  const path = Object.hasOwn(contactReturns, back) ? back : '/contact';
  const go = (state: 'ok' | 'erreur' | 'invalide', extra = '') => redirect(`${path}?${target.param}=${state}${extra}${target.anchor}`, 303);

  // Les robots reçoivent la même réponse qu’un envoi réussi, sans qu’aucun e-mail ne parte.
  if (looksAutomated(form)) return go('ok');
  const { contact } = (await getSite(context)).content;
  const input = validateContactMessage(form, contact.motives);
  if (!input) return go('invalide', `&motif=${encodeURIComponent(String(form.get('motif') ?? ''))}`);
  try {
    await deliverContactMessage(input, contact.motives[input.motif as keyof typeof contact.motives]?.subject ?? 'Message du site');
    return go('ok');
  } catch (error) {
    console.error('[contact message failed]', error instanceof Error ? error.message : error);
    return go('erreur', `&motif=${encodeURIComponent(input.motif)}`);
  }
};
