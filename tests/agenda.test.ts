import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agendaDays, agendaError, parseAgendaForm } from '../src/lib/agenda';

const today = '2027-01-05';
const form = (fields: Record<string, string>) => { const data = new FormData(); for (const [key, value] of Object.entries(fields)) data.set(key, value); return data; };
const morning = { on1: 'on', start1: '10:00', end1: '13:00' }, afternoon = { on2: 'on', start2: '14:00', end2: '18:00' };

test('Saving reads the checked ranges and repeats them on the following weeks', () => {
  assert.deepEqual(parseAgendaForm(form({ day: '2027-01-07', action: 'save', repeat: '4', ...morning, ...afternoon }), today), {
    days: ['2027-01-07', '2027-01-14', '2027-01-21', '2027-01-28', '2027-02-04'],
    ranges: [{ start: '10:00', end: '13:00' }, { start: '14:00', end: '18:00' }],
  });
  assert.deepEqual(parseAgendaForm(form({ day: today, action: 'save', repeat: '0', ...afternoon, start1: '10:00', end1: '13:00' }), today), { days: [today], ranges: [{ start: '14:00', end: '18:00' }] });
});
test('Closing ignores the repetition and removes every range of that day', () => {
  assert.deepEqual(parseAgendaForm(form({ day: '2027-01-07', action: 'close', repeat: '4', ...morning }), today), { days: ['2027-01-07'], ranges: [] });
});
test('Impossible requests are refused with a clear sentence', () => {
  const error = (fields: Record<string, string>) => (parseAgendaForm(form(fields), today) as { error: string }).error;
  assert.equal(error({ day: '2027-01-07', action: 'save', repeat: '0' }), 'Choisissez au moins une plage, ou fermez ce jour.');
  const hours = 'Vérifiez les heures : la fin doit suivre le début, sans chevauchement.';
  assert.equal(error({ day: '2027-01-07', action: 'save', repeat: '0', on1: 'on', start1: '13:00', end1: '10:00' }), hours);
  assert.equal(error({ day: '2027-01-07', action: 'save', repeat: '0', on1: 'on', start1: '10:15', end1: '11:30' }), hours);
  assert.equal(error({ day: '2027-01-07', action: 'save', repeat: '0', on1: 'on', start1: '10:00', end1: '15:00', ...afternoon }), hours);
  assert.equal(error({ day: '2027-01-04', action: 'save', repeat: '0', ...morning }), 'Ce jour est passé. Choisissez un jour à venir.');
  for (const fields of [{ day: 'abc', action: 'save', ...morning }, { day: '2027-01-07', action: 'x', ...morning }, { day: '2027-01-07', action: 'save', repeat: '52', ...morning }]) {
    assert.equal(error(fields as Record<string, string>), 'L’enregistrement a échoué. Rien n’a été modifié.');
  }
});
test('Database refusals are explained and name the day', () => {
  assert.equal(agendaError('booking_conflict:2027-01-07'), 'Rien n’a été modifié : un rendez-vous est confirmé le jeudi 7 janvier 2027 en dehors de ces heures.');
  assert.equal(agendaError('past_day'), 'Ce jour est passé. Choisissez un jour à venir.');
  assert.equal(agendaError('autre'), 'L’enregistrement a échoué. Rien n’a été modifié.');
});
test('Days group Paris hours and confirmed appointments', () => {
  const days = agendaDays([
    { start_at: '2027-01-07T13:00:00Z', end_at: '2027-01-07T17:00:00Z', kind: 'open' },
    { start_at: '2027-01-07T09:00:00Z', end_at: '2027-01-07T12:00:00Z', kind: 'open' },
    { start_at: '2027-07-07T08:00:00Z', end_at: '2027-07-07T11:00:00Z', kind: 'open' },
    { start_at: '2027-01-08T09:00:00Z', end_at: '2027-01-08T12:00:00Z', kind: 'blocked' },
  ], [
    { start_at: '2027-01-07T09:00:00Z', status: 'confirmed' }, { start_at: '2027-01-07T13:00:00Z', status: 'cancelled' },
  ]);
  assert.deepEqual(days.get('2027-01-07'), { ranges: [{ start: '10:00', end: '13:00' }, { start: '14:00', end: '18:00' }], booked: 1 });
  assert.deepEqual(days.get('2027-07-07'), { ranges: [{ start: '10:00', end: '13:00' }], booked: 0 });
  assert.equal(days.has('2027-01-08'), false);
});
