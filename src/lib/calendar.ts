/**
 * Calendrier mensuel partagé par la réservation et l’agenda de l’atelier.
 * Jours « AAAA-MM-JJ », mois « AAAA-MM ». Les calculs se font en UTC à midi :
 * ni le fuseau du navigateur ni un changement d’heure ne peuvent décaler un jour.
 */
const noon = (day: string) => new Date(`${day}T12:00:00Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);
const daysInMonth = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0, 12)).getUTCDate();

export const weekdays = [
  ['lu', 'lundi'], ['ma', 'mardi'], ['me', 'mercredi'], ['je', 'jeudi'], ['ve', 'vendredi'], ['sa', 'samedi'], ['di', 'dimanche'],
] as const;

export function parisDay(value = new Date()) {
  return value.toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
}

export function isMonth(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Semaines du mois, lundi en premier ; `null` pour les cases hors du mois. */
export function monthGrid(month: string): (string | null)[][] {
  const offset = (noon(`${month}-01`).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array(offset).fill(null);
  for (let day = 1; day <= daysInMonth(month); day++) cells.push(`${month}-${String(day).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

export function addMonths(month: string, count: number) {
  return iso(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + count, 1, 12))).slice(0, 7);
}

/** Dernier jour réservable : six mois après aujourd’hui. */
export function horizonDay(today: string) {
  const month = addMonths(today.slice(0, 7), 6);
  return `${month}-${String(Math.min(Number(today.slice(8)), daysInMonth(month))).padStart(2, '0')}`;
}

const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options });
const monthFormat = format({ month: 'long', year: 'numeric' });
const dayFormat = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const monthLabel = (month: string) => monthFormat.format(noon(`${month}-01`));
export const dayLabel = (day: string) => dayFormat.format(noon(day));

/** Le jour donné, puis le même jour des `weeks` semaines suivantes. */
export function repeatDays(day: string, weeks: 0 | 4 | 8) {
  return Array.from({ length: weeks + 1 }, (_, index) => {
    const date = noon(day);
    date.setUTCDate(date.getUTCDate() + index * 7);
    return iso(date);
  });
}
