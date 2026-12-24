import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildContent, contentDefaults, contentFromForm, mergeContent } from '../src/lib/site-content';
import { mediaSlots } from '../src/data/media-slots';
import { existsSync } from 'node:fs';

test('mergeContent keeps only known keys, strings only, and never numbers', () => {
  const defaults = { title: 'A', price: 50, items: [{ label: 'x', href: '/x' }] };
  const merged = mergeContent(defaults, { title: 'B', price: 1, injected: '<script>', items: [{ label: 'y' }, { label: 'z', href: '/z', extra: 1 }] });
  assert.deepEqual(merged, { title: 'B', price: 50, items: [{ label: 'y', href: '/x' }, { label: 'z', href: '/z' }] });
  assert.deepEqual(mergeContent(defaults, { title: 42, items: 'nope' }), defaults);
});

test('buildContent falls back to defaults and ignores unknown pages', () => {
  const content = buildContent([{ page: 'accueil', data: { about: { title: 'Nouveau' } } }, { page: 'pirate', data: {} }]);
  assert.equal(content.accueil.about.title, 'Nouveau');
  assert.equal(content.tarot, contentDefaults.tarot);
  assert.ok(!('pirate' in content));
});

test('contentFromForm rebuilds arrays (including empty ones) from field names', () => {
  const form = new FormData();
  form.append('f:presse.title', 'Presse');
  form.append('f:links.__array', '');
  form.append('ignored', 'x');
  const data = contentFromForm('presse', form) as { presse?: { title?: string } };
  assert.equal(data.presse?.title, 'Presse');
  const form2 = new FormData();
  form2.append('f:sections.1700000000000.title', 'Deux');
  form2.append('f:sections.0.title', 'Un');
  const bonjour = contentFromForm('bonjour', form2) as { sections: { title: string }[] };
  assert.deepEqual(bonjour.sections.map((section) => section.title), ['Un', 'Deux']);
});

test('media slots: unique keys and every default asset exists in src/assets', () => {
  const keys = mediaSlots.map((slot) => slot.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const slot of mediaSlots) {
    assert.ok(slot.defaults.length > 0, slot.key);
    for (const item of slot.defaults) assert.ok(existsSync(new URL(`../src/assets/${item.asset}`, import.meta.url)), `${slot.key}: ${item.asset}`);
  }
});

test('Saved booking texts keep their changes and receive the new closing message', () => {
  const content = buildContent([{ page: 'reservation', data: { intro: { title: 'Prendre rendez-vous' } } }]);
  assert.equal(content.reservation.intro.title, 'Prendre rendez-vous');
  assert.equal(content.reservation.closed.title, 'Les réservations reprennent bientôt');
  assert.equal(content.reservation.steps.date.calendar.next, 'Mois suivant');
});
