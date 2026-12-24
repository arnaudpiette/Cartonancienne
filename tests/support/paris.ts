import { parisDay } from '../../src/lib/calendar';

/** Jour situé `offset` jours après aujourd’hui, à Paris. */
export function dayAt(offset: number) {
  const date = new Date(`${parisDay()}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
/** Instant UTC correspondant à une heure de Paris, été comme hiver. */
export function parisInstant(day: string, time: string) {
  for (const offset of ['+01:00', '+02:00']) {
    const instant = new Date(`${day}T${time}:00${offset}`);
    if (instant.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }) === time) return instant.toISOString();
  }
  throw new Error(`Heure inexistante : ${day} ${time}`);
}
