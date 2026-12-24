import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

import { addMonths, dayLabel, horizonDay, monthLabel, parisDay } from '../src/lib/calendar';
import { dayAt, parisInstant } from './support/paris';

const day = dayAt(30);
const slot = { start_at: parisInstant(day, '10:00'), end_at: parisInstant(day, '11:00') };
const isDayRequest = (url: string) => new URL(url).searchParams.has('day');
const openDay = (page: Page) => page.getByRole('button', { name: /, disponible$/ });
async function mockSlots(page: Page) {
  await page.route('**/api/reservations?**', route => route.fulfill({ json: isDayRequest(route.request().url()) ? { slots: [slot] } : { days: [day] } }));
}
async function choose(page: Page, service = 'tarot-solo') {
  await page.goto('/reservation');
  await page.locator(`[name="service"][value="${service}"]`).check();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await openDay(page).click();
  await page.locator('[name="startAt"]').check();
  await page.getByRole('button', { name: 'Continuer' }).click();
}
async function coordinates(page: Page) {
  await page.getByLabel('Prénom', { exact: true }).fill('Élise');
  await page.getByLabel('Nom', { exact: true }).fill('Piette');
  await page.getByLabel('Adresse e-mail', { exact: true }).fill('elise@example.test');
  await page.getByRole('button', { name: 'Continuer' }).click();
}
async function accessible(page: Page) {
  const results = await new AxeBuilder({ page }).include('#booking').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(results.violations).toEqual([]);
}
test('No false confirmation from URL, no calendar on step one, selection required', async ({ page }) => {
  await page.goto('/reservation?confirmation=fake');
  await expect(page.locator('#booking-confirmed')).toBeHidden();
  await expect(page.locator('#booking-calendar')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled();
  await expect(page.locator('[data-step]:visible')).toHaveCount(1);
  await accessible(page);
});
for (const width of [320, 390, 768, 1440]) {
  for (const service of ['tarot-solo', 'roue-astrologique']) {
    test(`${service}: four steps, preserved inputs, summary and confirmation at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await mockSlots(page);
      let posts = 0;
      await page.route('**/api/reservations', async route => {
        posts++;
        const body = route.request().postDataJSON();
        expect(body.service).toBe(service); expect(body.email).toBe('elise@example.test');
        await new Promise(resolve => setTimeout(resolve, 150));
        await route.fulfill({ json: { booking: { id: 'test-booking', startAt: slot.start_at, duration: service === 'tarot-solo' ? 60 : 90, price: service === 'tarot-solo' ? 50 : 70, notification: 'pending' } } });
      });
      await choose(page, service);
      await expect(page.locator('#step-3-title')).toBeFocused();
      await page.getByRole('button', { name: 'Continuer' }).click();
      await expect(page.locator('#booking-first-name')).toBeFocused();
      await expect(page.getByRole('alert')).toBeVisible();
      await coordinates(page);
      await expect(page.locator('#booking-summary')).toContainText('10:00'); // Paris, despite New York browser timezone.
      await expect(page.locator('#booking-summary')).toContainText(service === 'tarot-solo' ? '50 €' : '70 €');
      await page.getByRole('button', { name: 'Retour', exact: true }).click();
      await expect(page.getByLabel('Prénom', { exact: true })).toHaveValue('Élise');
      await page.getByRole('button', { name: 'Retour', exact: true }).click();
      await expect(page.locator('[name="startAt"]')).toBeChecked();
      await page.getByRole('button', { name: 'Continuer' }).click();
      await page.getByRole('button', { name: 'Continuer' }).click();
      await expect(page.locator('[data-progress][aria-current="step"]')).toHaveAttribute('data-progress', '4');
      await expect(page.locator('[data-step]:visible')).toHaveCount(1);
      await accessible(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.getByRole('button', { name: 'Confirmer ma réservation' }).click();
      await expect(page.getByRole('button', { name: 'Confirmer ma réservation' })).toBeDisabled();
      await expect(page.locator('#booking-confirmed')).toBeVisible();
      await expect(page.locator('#booking-mail-status')).toContainText('ne réservez pas à nouveau');
      await expect(page.locator('#confirmed-title')).toBeFocused();
      expect(posts).toBe(1);
      await accessible(page);
    });
  }
}
test('Changing service clears the old slot and requests the correct duration', async ({ page }) => {
  await mockSlots(page); await choose(page);
  await page.getByRole('button', { name: 'Retour', exact: true }).click();
  await page.getByRole('button', { name: 'Retour', exact: true }).click();
  await page.locator('[value="roue-astrologique"]').check();
  const response = page.waitForRequest(request => request.url().includes('/api/reservations?') && request.url().includes('roue-astrologique'));
  await page.getByRole('button', { name: 'Continuer' }).click(); await response;
  await expect(openDay(page)).toBeVisible();
  await expect(page.locator('[name="startAt"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled();
});
test('Failure to load the days is explicit and can be retried', async ({ page }) => {
  let fail = true;
  await page.route('**/api/reservations?**', route => route.fulfill(fail ? { status: 503, json: { error: 'Indisponible pour le test' } } : { json: { days: [day] } }));
  await page.goto('/reservation?offre=tarot-solo');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('#slots-status')).toContainText('Indisponible');
  await expect(openDay(page)).toHaveCount(0);
  fail = false; await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(openDay(page)).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled();
});
test('Failure to load the hours keeps the calendar and can be retried', async ({ page }) => {
  let fail = true;
  await page.route('**/api/reservations?**', route => route.fulfill(!isDayRequest(route.request().url()) ? { json: { days: [day] } } : fail ? { status: 503, json: { error: 'Horaires indisponibles' } } : { json: { slots: [slot] } }));
  await page.goto('/reservation?offre=tarot-solo');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await openDay(page).click();
  await expect(page.locator('#slots-status')).toContainText('Horaires indisponibles');
  fail = false; await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.locator('[name="startAt"]')).toHaveCount(1);
});
test('Only open days are blue buttons, in the month of the first open day', async ({ page }) => {
  await mockSlots(page);
  await page.goto('/reservation?offre=tarot-solo');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('#calendar-month')).toHaveText(monthLabel(day.slice(0, 7)));
  const button = page.getByRole('button', { name: `${dayLabel(day)}, disponible`, exact: true });
  await expect(button).toHaveCount(1);
  await expect(button).toHaveCSS('background-color', 'rgb(8, 34, 70)');
  await expect(button).toHaveCSS('color', 'rgb(255, 253, 249)');
  await expect(page.locator('#booking-calendar table button')).toHaveCount(1);
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(button).toBeFocused();
  await expect(button).toHaveCSS('background-color', 'rgb(8, 34, 70)');
  await expect(page.locator('#slots-status')).toContainText('1 horaire disponible');
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled();
  await page.locator('[name="startAt"]').check();
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeEnabled();
});
test('Months are limited to today and the six-month horizon', async ({ page }) => {
  await mockSlots(page);
  await page.goto('/reservation?offre=tarot-solo');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(openDay(page)).toBeVisible();
  const month = page.locator('#calendar-month'), previous = page.getByRole('button', { name: 'Mois précédent' }), next = page.getByRole('button', { name: 'Mois suivant' });
  const first = parisDay().slice(0, 7), last = horizonDay(parisDay()).slice(0, 7);
  for (let i = 0; i < 8; i++) await previous.click({ force: true });
  await expect(month).toHaveText(monthLabel(first)); await expect(previous).toBeDisabled();
  await next.click(); await expect(month).toHaveText(monthLabel(addMonths(first, 1)));
  for (let i = 0; i < 8; i++) await next.click({ force: true });
  await expect(month).toHaveText(monthLabel(last)); await expect(next).toBeDisabled();
});
test('Calendar stays touchable, accessible and without overflow at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await mockSlots(page);
  await page.goto('/reservation?offre=tarot-solo');
  await page.getByRole('button', { name: 'Continuer' }).click();
  const box = (await openDay(page).boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(40); expect(box.height).toBeGreaterThanOrEqual(40);
  await openDay(page).click();
  await expect(page.locator('[name="startAt"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await accessible(page);
});
test('A day filled while the page was open loses its blue', async ({ page }) => {
  let taken = false;
  await page.route('**/api/reservations?**', route => {
    if (isDayRequest(route.request().url())) { taken = true; return route.fulfill({ json: { slots: [] } }); }
    return route.fulfill({ json: { days: taken ? [dayAt(31)] : [day, dayAt(31)] } });
  });
  await page.goto('/reservation?offre=tarot-solo');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: `${dayLabel(day)}, disponible` }).click();
  await expect(page.locator('#slots-status')).toContainText('Aucun créneau');
  await expect(page.getByRole('button', { name: `${dayLabel(day)}, disponible` })).toHaveCount(0);
});
test('When the shown month has no free day left, the calendar moves to the next free day', async ({ page }) => {
  const far = dayAt(100); let taken = false;
  await page.route('**/api/reservations?**', route => {
    if (isDayRequest(route.request().url())) { taken = true; return route.fulfill({ json: { slots: [] } }); }
    return route.fulfill({ json: { days: taken ? [far] : [day, far] } });
  });
  await page.goto('/reservation?offre=tarot-solo');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: `${dayLabel(day)}, disponible` }).click();
  await expect(page.locator('#calendar-month')).toHaveText(monthLabel(far.slice(0, 7)));
  await expect(page.getByRole('button', { name: `${dayLabel(far)}, disponible` })).toBeVisible();
});
test('A page left open overnight refreshes instead of getting stuck on yesterday', async ({ page }) => {
  const today = dayAt(0); let nextMorning = false;
  await page.route('**/api/reservations?**', route => isDayRequest(route.request().url())
    ? route.fulfill({ status: 400, json: { error: 'Choisissez un tirage et une date valides.' } })
    : route.fulfill({ json: { days: nextMorning ? [day] : [today, day] } }));
  await page.goto('/reservation?offre=tarot-solo');
  await page.getByRole('button', { name: 'Continuer' }).click();
  const stale = page.getByRole('button', { name: `${dayLabel(today)}, disponible` });
  await expect(stale).toBeVisible();
  nextMorning = true; await page.clock.setFixedTime(new Date(parisInstant(dayAt(1), '09:00')));
  await stale.click();
  await expect(stale).toHaveCount(0);
  await expect(page.getByRole('button', { name: `${dayLabel(day)}, disponible` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeHidden();
});
test('A late answer for the previous reading is ignored', async ({ page }) => {
  const roue = dayAt(33);
  await page.route('**/api/reservations?**', async route => {
    const solo = route.request().url().includes('tarot-solo');
    if (solo) await new Promise(resolve => setTimeout(resolve, 900));
    await route.fulfill({ json: { days: [solo ? day : roue] } }).catch(() => {});
  });
  await page.goto('/reservation?offre=tarot-solo');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: 'Retour', exact: true }).click();
  await page.locator('[value="roue-astrologique"]').check();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('button', { name: `${dayLabel(roue)}, disponible` })).toBeVisible();
  await page.waitForTimeout(1100);
  await expect(page.getByRole('button', { name: `${dayLabel(roue)}, disponible` })).toBeVisible();
  await expect(page.getByRole('button', { name: `${dayLabel(day)}, disponible` })).toHaveCount(0);
});
test('Slot conflict returns to calendar and preserves customer fields', async ({ page }) => {
  await mockSlots(page);
  await page.route('**/api/reservations', route => route.fulfill({ status: 409, json: { error: 'Créneau indisponible' } }));
  await choose(page); await coordinates(page);
  await page.getByRole('button', { name: 'Confirmer ma réservation' }).click();
  await expect(page.locator('[data-step="2"]')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Créneau indisponible');
  await expect(page.locator('#booking-confirmed')).toBeHidden();
  await openDay(page).click();
  await page.locator('[name="startAt"]').check(); await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByLabel('Adresse e-mail')).toHaveValue('elise@example.test');
});
test('Lost server response retries the same idempotency key without false success', async ({ page }) => {
  await mockSlots(page); const ids: string[] = [];
  await page.route('**/api/reservations', async route => {
    ids.push(route.request().postDataJSON().requestId);
    if (ids.length === 1) await route.abort('failed');
    else await route.fulfill({ json: { booking: { id: 'test', startAt: slot.start_at, duration: 60, price: 50, notification: 'simulation' } } });
  });
  await choose(page); await coordinates(page);
  await page.getByRole('button', { name: 'Confirmer ma réservation' }).click();
  await expect(page.getByRole('alert')).toContainText('même demande');
  await expect(page.locator('#booking-confirmed')).toBeHidden();
  await page.getByRole('button', { name: 'Confirmer ma réservation' }).click();
  await expect(page.locator('#booking-confirmed')).toBeVisible();
  expect(ids).toHaveLength(2); expect(ids[0]).toBe(ids[1]);
});
test('Keyboard selection and forward navigation move focus to current heading', async ({ page }) => {
  await mockSlots(page); await page.goto('/reservation');
  await page.locator('[value="tarot-solo"]').focus(); await page.keyboard.press('Space');
  await page.keyboard.press('Tab'); await expect(page.getByRole('button', { name: 'Continuer' })).toBeFocused();
  await page.keyboard.press('Enter'); await expect(page.locator('#step-2-title')).toBeFocused();
  await accessible(page);
});
test('Invalid email keeps the customer on the coordinates step', async ({ page }) => {
  await mockSlots(page);
  await page.goto('/reservation?offre=tarot-solo');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await openDay(page).click();
  await page.locator('[name="startAt"]').check();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel('Prénom', { exact: true }).fill('Test');
  await page.getByLabel('Nom', { exact: true }).fill('Client');
  await page.getByLabel('Adresse e-mail').fill('invalid-email');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('#booking-email')).toBeFocused();
  await expect(page.locator('#booking-email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('[data-step="3"]')).toBeVisible();
  await accessible(page);
});
test('API rejects invalid and cross-origin submissions; unavailable backend is never success', async ({ request }) => {
  expect((await request.get('/api/reservations?service=constructor&day=2030-07-01')).status()).toBe(400);
  expect((await request.get('/api/reservations?service=constructor')).status()).toBe(400);
  expect((await request.get('/api/reservations?service=tarot-solo&day=')).status()).toBe(400);
  expect((await request.get('/api/reservations?service=tarot-solo')).status()).toBe(503);
  expect((await request.get('/api/reservations?service=tarot-solo&day=2030-02-30')).status()).toBe(400);
  expect((await request.get('/api/reservations?service=tarot-solo&day=2030-07-01')).status()).toBe(503);
  expect((await request.post('/api/reservations', { data: {}, headers: { Origin: 'https://other.example' } })).status()).toBe(403);
  expect((await request.post('/api/reservations', { data: {} })).status()).toBe(400);
  const response = await request.post('/api/reservations', { data: { service: 'tarot-solo', startAt: slot.start_at, firstName: 'Test', lastName: 'Client', email: 'client@example.test', requestId: '27018a5d-ddc3-421a-86b4-c42e5cc3d209' } });
  expect(response.status()).toBe(503); expect(response.headers()['cache-control']).toBe('no-store');
});
