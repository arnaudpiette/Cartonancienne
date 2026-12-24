import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { dayAt } from './support/paris';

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
