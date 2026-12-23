import assert from 'node:assert/strict';
import { notificationAddress } from '../src/lib/notifications';
import { test } from 'node:test';
import { contactMailPayload, contactReturns, looksAutomated, validateContactMessage } from '../src/lib/contact-message';
import { buildContent } from '../src/lib/site-content';

const motives = { tarot: {}, ateliers: {} };
const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const valid = { motif: 'tarot', name: 'Camille', email: 'Camille@Example.org', message: 'Bonjour,\r\nune question.' };

test('validateContactMessage accepts a clean message and normalises it', () => {
  assert.deepEqual(validateContactMessage(form(valid), motives), { motif: 'tarot', name: 'Camille', email: 'camille@example.org', message: 'Bonjour,\nune question.' });
});

test('validateContactMessage rejects unknown motives, bad names, emails and messages', () => {
  assert.equal(validateContactMessage(form({ ...valid, motif: 'pirate' }), motives), null);
  assert.equal(validateContactMessage(form({ ...valid, motif: 'toString' }), motives), null);
  assert.equal(validateContactMessage(form({ ...valid, name: '' }), motives), null);
  assert.equal(validateContactMessage(form({ ...valid, name: 'A\nBcc: x@y.z' }), motives), null);
  assert.equal(validateContactMessage(form({ ...valid, name: 'x'.repeat(121) }), motives), null);
  assert.equal(validateContactMessage(form({ ...valid, email: 'pas-une-adresse' }), motives), null);
  assert.equal(validateContactMessage(form({ ...valid, message: '   ' }), motives), null);
  assert.equal(validateContactMessage(form({ ...valid, message: 'x'.repeat(5001) }), motives), null);
  assert.equal(validateContactMessage(form({ ...valid, message: 'a\u0000b' }), motives), null);
});

test('looksAutomated catches the honeypot and too-fast submissions', () => {
  const now = 1_000_000;
  assert.equal(looksAutomated(form({ website: 'http://spam' }), now), true);
  assert.equal(looksAutomated(form({ started: String(now - 1000) }), now), true);
  assert.equal(looksAutomated(form({ started: String(now - 5000) }), now), false);
  assert.equal(looksAutomated(form({}), now), false);
});

test('contactMailPayload goes to the workshop with the visitor as reply-to', () => {
  const payload = contactMailPayload({ motif: 'tarot', name: 'Camille', email: 'camille@example.org', message: 'Bonjour' }, 'Tirage de tarot', { adminEmail: 'atelier@example.org', from: 'Site <site@example.org>' });
  assert.deepEqual(payload.to, ['atelier@example.org']);
  assert.equal(payload.reply_to, 'camille@example.org');
  assert.equal(payload.from, 'Site <site@example.org>');
  assert.match(payload.subject, /Tirage de tarot — Camille/);
  assert.match(payload.text, /Bonjour/);
  assert.throws(() => contactMailPayload({ motif: 'tarot', name: 'C', email: 'c@e.org', message: 'm' }, 's', { adminEmail: '' }));
});

test('only known pages can be used as a return address', () => {
  assert.deepEqual(Object.keys(contactReturns).sort(), ['/ateliers', '/contact']);
});

test('every contact link used by the new blocks points to an existing motive', () => {
  const content = buildContent([]);
  const motif = (href: string) => new URL(href, 'https://example.org').searchParams.get('motif');
  for (const href of [content.accueil.gift.href, content.illustrations.commission.href]) {
    const key = motif(href);
    assert.ok(key && Object.hasOwn(content.contact.motives, key), `${href} → motif inconnu`);
  }
  assert.ok(Object.hasOwn(content.contact.motives, 'ceramique'));
  assert.ok(Object.hasOwn(content.contact.motives, content.ateliers.workshopActions.dates.contactMotif));
});

test('legal pages have content and the footer links to them', () => {
  const content = buildContent([]);
  for (const doc of [content.legal.mentions, content.legal.privacy, content.legal.terms]) {
    assert.ok(doc.title && doc.sections.length > 2);
    assert.ok(!doc.sections.some((section) => section.paragraphs.some((paragraph) => /\[à |\[adresse|\[numéro|à préciser/i.test(paragraph))), `${doc.title} contient un texte à compléter`);
  }
  assert.equal(content.footer.privacy.href, '/confidentialite');
  assert.equal(content.footer.terms.href, '/conditions-generales');
  assert.match(content.footer.credit.label, /2026 arnaudpiette\.com/);
});

test('site messages go to the notification mailbox, falling back to the admin sign-in address', () => {
  assert.equal(notificationAddress('reservations@example.org', 'admin@example.org'), 'reservations@example.org');
  assert.equal(notificationAddress('  ', 'admin@example.org'), 'admin@example.org');
  assert.equal(notificationAddress(undefined, undefined), '');
});
