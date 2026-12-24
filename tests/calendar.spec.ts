import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { dayLabel, monthLabel, parisDay } from '../src/lib/calendar';
import { dayAt, parisInstant } from './support/paris';

const setState = (request: APIRequestContext, state: object) => request.post('http://127.0.0.1:55434/__state', { data: state });
async function accessible(page: Page, selector: string) {
  const results = await new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(results.violations).toEqual([]);
}
const closedTitle = 'Les réservations reprennent bientôt';

test('Nothing open for either reading: a closing message replaces the booking form', async ({ page, request }) => {
  await setState(request, {});
  await page.goto('/reservation');
  await expect(page.getByRole('heading', { name: closedTitle })).toBeVisible();
  await expect(page.locator('#booking a[href="/contact#formulaire"]')).toHaveText(/Écrire à l’atelier/);
  await expect(page.locator('#booking-form')).toHaveCount(0);
  await expect(page.locator('#booking-progress')).toHaveCount(0);
  await accessible(page, '#booking');
});
test('Only one reading is closed: the message appears at the date step and leads back to the other', async ({ page, request }) => {
  await setState(request, { days: { 'tarot-solo': [dayAt(10)], 'roue-astrologique': [] } });
  await page.goto('/reservation?offre=roue-astrologique');
  await expect(page.getByText(closedTitle)).toBeHidden();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('[data-step="2"]').getByText(closedTitle)).toBeVisible();
  await expect(page.locator('#booking-calendar')).toBeHidden();
  await accessible(page, '#booking');
  await page.getByRole('button', { name: 'Choisir l’autre tirage' }).click();
  await expect(page.locator('#step-1-title')).toBeFocused();
  await page.locator('[value="tarot-solo"]').check();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('button', { name: /, disponible$/ })).toHaveCount(1);
  await expect(page.locator('[data-step="2"]').getByText(closedTitle)).toBeHidden();
});
test('A database failure never looks like a holiday', async ({ page, request }) => {
  await setState(request, { daysError: true });
  await page.goto('/reservation?offre=tarot-solo');
  await expect(page.locator('#booking-form')).toBeVisible();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('#slots-status')).toContainText('Impossible de consulter');
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible();
  await expect(page.getByText(closedTitle)).toBeHidden();
});

const calls = async (request: APIRequestContext) => (await request.get('http://127.0.0.1:55434/__calls')).json();
const openWindow = (day: string, start = '10:00', end = '13:00') => ({ id: `${day}-${start}`, start_at: parisInstant(day, start), end_at: parisInstant(day, end), kind: 'open', note: null });
const agendaUrl = (day: string) => `/admin/agenda?mois=${day.slice(0, 7)}&jour=${day}`;
async function signIn(page: Page) {
  await page.goto('/login');
  await page.locator('#username').fill('C@rtosev');
  await page.locator('#password').fill('mot-de-passe-factice');
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/admin$/);
}
const day = dayAt(20);

test('Agenda: open days are blue, appointments are announced, closed days propose the usual hours', async ({ page, request }) => {
  await setState(request, { windows: [openWindow(day)], appointments: [{ id: 'a', service_slug: 'tarot-solo', customer_name: 'Test', customer_email: 't@example.test', start_at: parisInstant(day, '10:00'), end_at: parisInstant(day, '11:00'), status: 'confirmed' }] });
  await signIn(page);
  await page.goto(`/admin/agenda?mois=${day.slice(0, 7)}`);
  const open = page.getByRole('link', { name: `${dayLabel(day)}, ouvert, 1 rendez-vous`, exact: true });
  await expect(open).toHaveCSS('background-color', 'rgb(8, 34, 70)');
  await open.click();
  await expect(page.locator('[name="start1"]')).toHaveValue('10:00');
  await expect(page.getByLabel('Matin', { exact: true })).toBeChecked();
  await expect(page.getByLabel('Après-midi', { exact: true })).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Fermer ce jour' })).toBeVisible();
  const closed = dayAt(22);
  await page.goto(agendaUrl(closed));
  await expect(page.getByRole('link', { name: `${dayLabel(closed)}, fermé`, exact: true })).toHaveAttribute('aria-current', 'date');
  await expect(page.getByLabel('Matin', { exact: true })).toBeChecked(); await expect(page.getByLabel('Après-midi', { exact: true })).toBeChecked();
  for (const [name, value] of [['start1', '10:00'], ['end1', '13:00'], ['start2', '14:00'], ['end2', '18:00']]) await expect(page.locator(`[name="${name}"]`)).toHaveValue(value);
  await expect(page.getByRole('button', { name: 'Fermer ce jour' })).toHaveCount(0);
  await expect(page.getByText('Bloquer cette période')).toHaveCount(0);
});
test('Agenda: an afternoon-only day is shown as an afternoon', async ({ page, request }) => {
  await setState(request, { windows: [openWindow(day, '15:00', '17:00')] });
  await signIn(page); await page.goto(agendaUrl(day));
  await expect(page.getByLabel('Matin', { exact: true })).not.toBeChecked();
  await expect(page.getByLabel('Après-midi', { exact: true })).toBeChecked();
  await expect(page.locator('[name="start2"]')).toHaveValue('15:00'); await expect(page.locator('[name="end2"]')).toHaveValue('17:00');
});
test('Agenda: a refused or impossible change is explained', async ({ page, request }) => {
  await setState(request, { windows: [openWindow(day)], rpcError: `booking_conflict:${day}` });
  await signIn(page); await page.goto(agendaUrl(day));
  await page.getByRole('button', { name: 'Fermer ce jour' }).click();
  await expect(page.getByRole('alert')).toContainText(`un rendez-vous est confirmé le ${dayLabel(day)}`);
  await expect(page).toHaveURL(new RegExp(`jour=${day}`));
  await page.getByLabel('Matin', { exact: true }).uncheck();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('alert')).toContainText('Choisissez au moins une plage');
});
test('Agenda: unknown months and days fall back to the current month', async ({ page, request }) => {
  await setState(request, {}); await signIn(page);
  for (const query of ['?mois=2027-13&jour=abc', '?mois=2001-01', '?mois=2099-01', `?jour=${dayAt(-1)}`]) {
    await page.goto(`/admin/agenda${query}`);
    await expect(page.locator('.calendar-month')).toHaveText(monthLabel(parisDay().slice(0, 7)));
    await expect(page.getByRole('button', { name: 'Enregistrer' })).toHaveCount(0);
  }
});
test('Agenda: a read failure never shows every day as closed', async ({ page, request }) => {
  await setState(request, { tablesError: true }); await signIn(page); await page.goto(agendaUrl(day));
  await expect(page.getByRole('alert')).toContainText('Impossible de lire l’agenda');
  await expect(page.locator('.calendar')).toHaveCount(0);
});
test('Agenda: usable at 320px and accessible', async ({ page, request }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await setState(request, { windows: [openWindow(day)] });
  await signIn(page); await page.goto(agendaUrl(day));
  const box = (await page.getByRole('link', { name: `${dayLabel(day)}, ouvert` }).boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(40); expect(box.height).toBeGreaterThanOrEqual(40);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await accessible(page, '#calendrier');
});
test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('Agenda: opening, repeating and closing a day', async ({ page, request }) => {
    await setState(request, { windows: [openWindow(day)] });
    await signIn(page); await page.goto(agendaUrl(day));
    await page.locator('[name="end1"]').selectOption('12:30');
    await page.getByLabel('Répéter').selectOption('4');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('status')).toContainText('Jour enregistré.');
    await expect(page).toHaveURL(new RegExp(`mois=${day.slice(0, 7)}&jour=${day}`));
    expect(await calls(request)).toEqual([{ fn: 'admin_replace_days', args: { p_days: [20, 27, 34, 41, 48].map(dayAt), p_ranges: [{ start: '10:00', end: '12:30' }] } }]);
    await page.getByRole('button', { name: 'Fermer ce jour' }).click();
    await expect(page.getByRole('status')).toContainText('Jour fermé.');
    expect((await calls(request))[1]).toEqual({ fn: 'admin_replace_days', args: { p_days: [day], p_ranges: [] } });
  });
});
