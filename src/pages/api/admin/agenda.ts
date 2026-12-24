import type { APIRoute } from 'astro';
import { agendaError, parseAgendaForm } from '../../../lib/agenda';
import { parisDay } from '../../../lib/calendar';
import { isBookingDay } from '../../../data/booking';
import { isAdmin, supabaseServer } from '../../../lib/supabase';

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  if (!await isAdmin(cookies, request)) return new Response('Forbidden', { status: 403 });
  const form = await request.formData();
  const day = String(form.get('day') || '');
  const back = (message: string, failed = false) => {
    const query = new URLSearchParams(isBookingDay(day) ? { mois: day.slice(0, 7), jour: day } : {});
    query.set('message', message);
    if (failed) query.set('erreur', '1');
    return redirect(`/admin/agenda?${query}#calendrier`, 303);
  };
  const change = parseAgendaForm(form, parisDay());
  if ('error' in change) return back(change.error, true);
  const client = supabaseServer(cookies, request); if (!client) return new Response('Supabase not configured', { status: 503 });
  const { error } = await client.rpc('admin_replace_days', { p_days: change.days, p_ranges: change.ranges });
  if (error) return back(agendaError(error.message), true);
  return back(!change.ranges.length ? 'Jour fermé.' : change.days.length > 1 ? `Jour enregistré. Mêmes heures sur les ${change.days.length - 1} semaines suivantes.` : 'Jour enregistré.');
};
