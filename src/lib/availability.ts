import type { BookingServiceSlug } from '../data/booking';
import { horizonDay, parisDay } from './calendar';
import type { supabaseServer } from './supabase';

type Client = NonNullable<ReturnType<typeof supabaseServer>>;

/** Jours libres d’aujourd’hui à six mois ; `null` si la lecture a échoué (à ne pas confondre avec « aucun jour »). */
export async function availableDays(client: Client | null, service: BookingServiceSlug): Promise<string[] | null> {
  if (!client) return null;
  const today = parisDay();
  try {
    const { data, error } = await client.rpc('public_available_days', { p_service_slug: service, p_from: today, p_to: horizonDay(today) });
    return error ? null : (data ?? []).map((row: { day: string }) => row.day);
  } catch { return null; }
}

/** Fermé seulement si chaque lecture a réussi et ne contient aucun jour : une panne ne ressemble jamais à des vacances. */
export function isClosed(results: (string[] | null)[]) {
  return results.every(days => days?.length === 0);
}
