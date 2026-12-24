import { isBookingDay } from '../data/booking';
import { dayLabel, parisDay, repeatDays } from './calendar';

export type DayRange = { start: string; end: string };
export type AgendaDay = { ranges: DayRange[]; booked: number };
type Window = { start_at: string; end_at: string; kind: string };
type Appointment = { start_at: string; status: string };

const parisTime = (value: string) => new Date(value).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });

/** Heures ouvertes et rendez-vous confirmés, regroupés par jour de Paris. */
export function agendaDays(windows: Window[], appointments: Appointment[]) {
  const days = new Map<string, AgendaDay>();
  const at = (instant: string) => {
    const day = parisDay(new Date(instant));
    if (!days.has(day)) days.set(day, { ranges: [], booked: 0 });
    return days.get(day)!;
  };
  windows.filter(window => window.kind === 'open').sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at))
    .forEach(window => at(window.start_at).ranges.push({ start: parisTime(window.start_at), end: parisTime(window.end_at) }));
  appointments.filter(appointment => appointment.status === 'confirmed').forEach(appointment => { at(appointment.start_at).booked++; });
  return days;
}

const FAILED = 'L’enregistrement a échoué. Rien n’a été modifié.';
const PAST = 'Ce jour est passé. Choisissez un jour à venir.';
const HOURS = 'Vérifiez les heures : la fin doit suivre le début, sans chevauchement.';

/** Traduit le formulaire d’un jour. La base revérifie toutes ces règles. */
export function parseAgendaForm(form: FormData, today: string): { days: string[]; ranges: DayRange[] } | { error: string } {
  const read = (name: string) => String(form.get(name) ?? '');
  const day = read('day'), action = read('action'), weeks = Number(read('repeat') || 0);
  if (!isBookingDay(day)) return { error: FAILED };
  if (day < today) return { error: PAST };
  if (action === 'close') return { days: [day], ranges: [] };
  if (action !== 'save' || (weeks !== 0 && weeks !== 4 && weeks !== 8)) return { error: FAILED };
  const ranges = ['1', '2'].filter(index => form.has(`on${index}`)).map(index => ({ start: read(`start${index}`), end: read(`end${index}`) }))
    .sort((a, b) => a.start.localeCompare(b.start));
  if (!ranges.length) return { error: 'Choisissez au moins une plage, ou fermez ce jour.' };
  const time = /^([01]\d|2[0-3]):(00|30)$/;
  if (ranges.some((range, index) => !time.test(range.start) || !time.test(range.end) || range.end <= range.start || (index > 0 && range.start < ranges[index - 1].end))) return { error: HOURS };
  return { days: repeatDays(day, weeks), ranges };
}

/** Phrase affichée quand la base refuse l’enregistrement. */
export function agendaError(message: string) {
  const conflict = /booking_conflict:(\d{4}-\d{2}-\d{2})/.exec(message);
  if (conflict) return `Rien n’a été modifié : un rendez-vous est confirmé le ${dayLabel(conflict[1])} en dehors de ces heures.`;
  return message.includes('past_day') ? PAST : FAILED;
}
