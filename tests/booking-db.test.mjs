// Fixed loopback destination only: never consume a production database environment variable.
// Prerequisite: a disposable PostgreSQL 17 instance on 127.0.0.1:55432, user postgres, trust auth.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import pg from 'pg';

const connection = { host: '127.0.0.1', port: 55432, user: 'postgres', database: 'postgres', connectionTimeoutMillis: 3000 };
const database = `cartonancienne_qa_${Date.now()}`;
test('Isolated PostgreSQL: migrations, RLS, conflicts, retries, DST and outbox', async t => {
  const admin = new pg.Client(connection); await admin.connect();
  await admin.query(`create database ${database}`);
  const pool = new pg.Pool({ ...connection, database });
  t.after(async () => {
    await pool.end();
    // pool.end() rend la main avant la fermeture côté serveur : une suppression forcée couperait ces connexions en erreur.
    for (let i = 0; i < 50 && (await admin.query('select 1 from pg_stat_activity where datname=$1', [database])).rowCount; i++) await new Promise(resolve => setTimeout(resolve, 20));
    await admin.query(`drop database ${database} with (force)`); await admin.end();
  });
  await pool.query(`do $$ begin if not exists(select from pg_roles where rolname='anon') then create role anon; end if; if not exists(select from pg_roles where rolname='authenticated') then create role authenticated; end if; end $$;
    create schema auth;
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    grant usage on schema auth to public; grant execute on function auth.jwt() to public;`);
  for (const name of ['002_booking_agenda.sql', '003_fix_booking_slot_ambiguity.sql', '004_fix_agenda_admin_grants.sql', '005_fix_agenda_move_ambiguity.sql', '006_notification_delivery_outbox.sql', '009_booking_request_idempotency.sql', '20261111222342_keep_legacy_booking_rpc_during_rollout.sql', '20261112000222_notification_email_event_timestamp.sql', '20261224090000_booking_calendar.sql']) {
    await pool.query(await readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8'));
  }
  // Portfolio migrations 001, 007 and 008 are outside this isolated booking fixture.
  const asRole = async (role, sql, values = [], claims = {}) => {
    const client = await pool.connect();
    try {
      await client.query('begin'); await client.query(`set local role ${role}`);
      await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      const result = await client.query(sql, values); await client.query('commit'); return result;
    } catch (error) { await client.query('rollback'); throw error; } finally { client.release(); }
  };
  const create = (id, start = '2030-07-01T08:00:00Z', service = 'tarot-solo', email = 'client@example.test') => asRole('anon', 'select * from public.create_public_booking_once($1,$2,$3,$4,$5)', [id, service, start, 'Test Client', email]);
  await pool.query("insert into public.availability_windows(start_at,end_at,kind) values ('2030-07-01T06:00:00Z','2030-07-01T18:00:00Z','open')");

  await t.test('Anonymous and non-admin users cannot read private booking data or administer availability', async () => {
    await assert.rejects(asRole('anon', 'select * from public.appointments'), /permission denied/);
    await assert.rejects(asRole('anon', 'select * from public.booking_request_keys'), /permission denied/);
    assert.equal((await asRole('authenticated', 'select * from public.appointments')).rows.length, 0);
    await assert.rejects(asRole('authenticated', "select public.admin_set_availability('2030-08-01 10:00','2030-08-01 12:00','open')"), /forbidden/);
    // Older deployed servers keep their existing RPC while the new wrapper is rolled out.
    assert.equal((await asRole('anon', "select has_function_privilege('anon','public.create_public_booking(text,timestamptz,text,text)','execute') as allowed")).rows[0].allowed, true);
  });
  let booked;
  await t.test('Concurrent retries of the same request return exactly one booking and notification', async () => {
    const key = randomUUID(); const results = await Promise.all([create(key), create(key), create(key)]);
    booked = results[0].rows[0];
    assert.ok(results.every(result => result.rows[0].id === booked.id));
    assert.equal(booked.duration_minutes, 60); assert.equal(booked.price_eur, 50);
    assert.equal((await pool.query('select count(*)::int as n from public.appointments')).rows[0].n, 1);
    assert.equal((await pool.query('select count(*)::int as n from public.booking_notifications')).rows[0].n, 1);
    await assert.rejects(create(key, '2030-07-01T10:00:00Z'), /request_mismatch/);
  });
  await t.test('Two distinct requests for overlapping 60/90 minute intervals yield one success', async () => {
    const results = await Promise.allSettled([create(randomUUID(), '2030-07-01T11:00:00Z', 'roue-astrologique'), create(randomUUID(), '2030-07-01T11:30:00Z')]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    const failure = results.find(result => result.status === 'rejected'); assert.match(failure.reason.message, /slot_(conflict|unavailable)/);
  });
  await t.test('Database computes Roue duration and price, rejects past, off-grid and blocked slots', async () => {
    const result = (await create(randomUUID(), '2030-07-01T14:00:00Z', 'roue-astrologique')).rows[0];
    assert.equal(result.duration_minutes, 90); assert.equal(result.price_eur, 70);
    await assert.rejects(create(randomUUID(), '2020-07-01T08:00:00Z'), /slot_unavailable/);
    await assert.rejects(create(randomUUID(), '2030-07-01T16:07:00Z'), /slot_unavailable/);
    await pool.query("insert into public.availability_windows(start_at,end_at,kind) values('2030-07-01T16:00Z','2030-07-01T18:00Z','blocked')");
    await assert.rejects(create(randomUUID(), '2030-07-01T16:00:00Z'), /slot_unavailable/);
  });
  await t.test('Notification claim is atomic; failure persists and retry cannot resend completed recipients', async () => {
    const args = [booked.notification_id, 'customer', booked.notification_token];
    const results = await Promise.all([asRole('anon', 'select * from public.claim_booking_notification_delivery($1,$2,$3)', args), asRole('anon', 'select * from public.claim_booking_notification_delivery($1,$2,$3)', args)]);
    assert.equal(results.filter(result => result.rows[0].claimed).length, 1);
    const lease = results.find(result => result.rows[0].claimed).rows[0].lease_id;
    const eventAt = results.find(result => result.rows[0].claimed).rows[0].event_at;
    assert.ok(eventAt);
    await asRole('anon', 'select public.complete_booking_notification_delivery($1,$2,$3,$4,$5,$6)', [booked.notification_id, 'customer', lease, false, 'Simulated failure', booked.notification_token]);
    assert.equal((await pool.query('select status from public.booking_notifications where id=$1', [booked.notification_id])).rows[0].status, 'failed');
    const retry = (await asRole('anon', 'select * from public.claim_booking_notification_delivery($1,$2,$3)', args)).rows[0]; assert.equal(retry.claimed, true);
    assert.equal(new Date(retry.event_at).getTime(), new Date(eventAt).getTime());
    await asRole('anon', 'select public.complete_booking_notification_delivery($1,$2,$3,$4,$5,$6)', [booked.notification_id, 'customer', retry.lease_id, true, null, booked.notification_token]);
    assert.equal((await asRole('anon', 'select * from public.claim_booking_notification_delivery($1,$2,$3)', args)).rows[0].claimed, false);
    await assert.rejects(asRole('anon', 'select * from public.claim_booking_notification_delivery($1,$2,$3)', [booked.notification_id, 'admin', randomUUID()]), /forbidden/);
  });
  await t.test('Paris DST uses real UTC instants for both repeated local times', async () => {
    await pool.query("insert into public.availability_windows(start_at,end_at,kind) values('2030-10-26T22:00Z','2030-10-27T23:00Z','open')");
    const slots = (await asRole('anon', "select start_at, to_char(start_at at time zone 'Europe/Paris','HH24:MI') as local from public.public_available_slots('tarot-solo','2030-10-27')")).rows;
    const repeated = slots.filter(slot => slot.local === '02:00'); assert.equal(repeated.length, 2); assert.notEqual(repeated[0].start_at.getTime(), repeated[1].start_at.getTime());
  });
  await t.test('Admin move and cancellation preserve the appointment and create outbox events', async () => {
    await asRole('authenticated', "select * from public.admin_change_appointment($1,'2030-07-01 11:00',false)", [booked.id], { app_metadata: { role: 'admin' } });
    await asRole('authenticated', 'select * from public.admin_change_appointment($1,null,true)', [booked.id], { app_metadata: { role: 'admin' } });
    assert.equal((await pool.query('select status from public.appointments where id=$1', [booked.id])).rows[0].status, 'cancelled');
    assert.deepEqual((await pool.query('select event from public.booking_notifications where appointment_id=$1 order by created_at', [booked.id])).rows.map(row => row.event), ['confirmed', 'changed', 'cancelled']);
    assert.equal((await asRole('authenticated', 'select * from public.appointments', [], { app_metadata: { role: 'admin' } })).rows.length, 3);
  });
  // Calendrier : jours relatifs à aujourd’hui (Paris), indépendants des plages 2030 ci-dessus.
  const dayAt = (offset) => { const d = new Date(`${new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' })}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0, 10); };
  const range = (start, end) => ({ start, end });
  const asAdmin = (sql, values) => asRole('authenticated', sql, values, { app_metadata: { role: 'admin' } });
  const replace = (days, ranges) => asAdmin('select public.admin_replace_days($1::date[], $2::jsonb)', [days, JSON.stringify(ranges)]);
  const openDays = async (service, from = dayAt(0), to = dayAt(190)) => (await asRole('anon', 'select day::text from public.public_available_days($1,$2,$3) order by day', [service, from, to])).rows.map(row => row.day);
  const windowsOn = async (day) => (await pool.query("select to_char(start_at at time zone 'Europe/Paris','HH24:MI') || '-' || to_char(end_at at time zone 'Europe/Paris','HH24:MI') as w from public.availability_windows where (start_at at time zone 'Europe/Paris')::date=$1 order by start_at", [day])).rows.map(row => row.w);
  const appoint = (day, start, end, status = 'confirmed') => pool.query("insert into public.appointments(service_slug,customer_name,customer_email,start_at,end_at,status) values('tarot-solo','Test','t@example.test',($1::date+$2::time) at time zone 'Europe/Paris',($1::date+$3::time) at time zone 'Europe/Paris',$4)", [day, start, end, status]);

  await t.test('Open days depend on the duration of the chosen reading', async () => {
    await replace([dayAt(20)], [range('10:00', '11:00')]);
    assert.deepEqual(await openDays('tarot-solo'), [dayAt(20)]);
    assert.deepEqual(await openDays('roue-astrologique'), []);
  });
  await t.test('A fully booked day is not open', async () => {
    await replace([dayAt(21)], [range('10:00', '11:00')]);
    assert.ok((await openDays('tarot-solo')).includes(dayAt(21)));
    await appoint(dayAt(21), '10:00', '11:00');
    assert.ok(!(await openDays('tarot-solo')).includes(dayAt(21)));
  });
  await t.test('Today is not open once its last start time has passed', async () => {
    const { rows: [{ id }] } = await pool.query("insert into public.availability_windows(start_at,end_at,kind) values(now()-interval '3 hours',now()+interval '30 minutes','open') returning id");
    assert.ok(!(await openDays('tarot-solo')).includes(dayAt(0)));
    await pool.query('delete from public.availability_windows where id=$1', [id]);
  });
  await t.test('Past days are never listed and the period is capped', async () => {
    await pool.query("insert into public.availability_windows(start_at,end_at,kind) values(now()-interval '3 days',now()-interval '2 days 12 hours','open')");
    assert.ok((await openDays('tarot-solo', dayAt(-10), dayAt(100))).every(day => day >= dayAt(0)));
    await assert.rejects(openDays('tarot-solo', dayAt(0), dayAt(191)), /invalid_range/);
  });
  await t.test('Only administrators can replace the hours of a day', async () => {
    const args = [[dayAt(22)], '[]'];
    await assert.rejects(asRole('anon', 'select public.admin_replace_days($1::date[], $2::jsonb)', args), /permission denied/);
    await assert.rejects(asRole('authenticated', 'select public.admin_replace_days($1::date[], $2::jsonb)', args), /forbidden/);
  });
  await t.test('Saving replaces the hours of the chosen days only; an empty list closes the day', async () => {
    await replace([dayAt(23), dayAt(24)], [range('10:00', '13:00'), range('14:00', '18:00')]);
    assert.deepEqual(await windowsOn(dayAt(23)), ['10:00-13:00', '14:00-18:00']);
    await pool.query("insert into public.availability_windows(start_at,end_at,kind) values(($1::date+time '10:00') at time zone 'Europe/Paris',($1::date+time '11:00') at time zone 'Europe/Paris','blocked')", [dayAt(23)]);
    await replace([dayAt(23)], [range('10:00', '13:00')]);
    assert.deepEqual(await windowsOn(dayAt(23)), ['10:00-13:00']);
    assert.deepEqual(await windowsOn(dayAt(24)), ['10:00-13:00', '14:00-18:00']);
    await replace([dayAt(23)], []);
    assert.deepEqual(await windowsOn(dayAt(23)), []);
  });
  await t.test('Invalid hours, empty day lists and past days are rejected', async () => {
    for (const ranges of [[range('10:15', '11:30')], [range('11:00', '11:00')], [range('12:00', '11:00')], [range('10:00', '12:00'), range('11:30', '13:00')],
      [range('08:00', '09:00'), range('10:00', '11:00'), range('12:00', '13:00')], [range('abc', '11:00')], [{ start: '10:00' }], { start: '10:00' }, null]) {
      await assert.rejects(replace([dayAt(25)], ranges), /invalid_range/, JSON.stringify(ranges));
    }
    await assert.rejects(replace([], [range('10:00', '11:00')]), /invalid_range/);
    await assert.rejects(replace([dayAt(-1)], [range('10:00', '11:00')]), /past_day/);
  });
  await t.test('A confirmed appointment blocks incompatible hours and the whole repetition is undone', async () => {
    const days = [30, 37, 44, 51, 58].map(dayAt);
    await replace(days, [range('10:00', '13:00')]);
    await appoint(days[2], '10:00', '11:30');
    await assert.rejects(replace([days[2]], [range('10:00', '11:00')]), new RegExp(`booking_conflict:${days[2]}`));
    await assert.rejects(replace([days[2]], []), new RegExp(`booking_conflict:${days[2]}`));
    await assert.rejects(replace(days, [range('14:00', '18:00')]), new RegExp(`booking_conflict:${days[2]}`));
    for (const day of days) assert.deepEqual(await windowsOn(day), ['10:00-13:00']);
    await replace([days[2]], [range('10:00', '11:30')]);
    assert.deepEqual(await windowsOn(days[2]), ['10:00-11:30']);
  });
  await t.test('A cancelled appointment does not block a change', async () => {
    await replace([dayAt(31)], [range('10:00', '13:00')]);
    await appoint(dayAt(31), '10:00', '11:00', 'cancelled');
    await replace([dayAt(31)], []);
    assert.deepEqual(await windowsOn(dayAt(31)), []);
  });
  await t.test('A window spanning midnight is refused rather than truncated', async () => {
    await pool.query("insert into public.availability_windows(start_at,end_at,kind) values(($1::date+time '22:00') at time zone 'Europe/Paris',($1::date+interval '1 day 2 hours') at time zone 'Europe/Paris','open')", [dayAt(70)]);
    for (const day of [dayAt(70), dayAt(71)]) await assert.rejects(replace([day], [range('10:00', '11:00')]), new RegExp(`window_spans_days:${day}`));
  });
  await t.test('Hours stay in Paris time on the day clocks change', async () => {
    await replace(['2031-03-30'], [range('10:00', '13:00')]);
    const { rows } = await asRole('anon', "select to_char(start_at at time zone 'Europe/Paris','HH24:MI') as local from public.public_available_slots('tarot-solo','2031-03-30')");
    assert.deepEqual(rows.map(row => row.local), ['10:00', '10:30', '11:00', '11:30', '12:00']);
  });
  await t.test('Three years of history do not slow the calendar down', async () => {
    await pool.query("delete from public.availability_windows");
    await pool.query(`insert into public.availability_windows(start_at,end_at,kind)
      select (d + s) at time zone 'Europe/Paris', (d + e) at time zone 'Europe/Paris', 'open'
      from (select ((now() at time zone 'Europe/Paris')::date + n) as d from generate_series(-1095, 60) n) days, (values (time '10:00', time '13:00'), (time '14:00', time '18:00')) hours(s, e)`);
    await pool.query('analyze public.availability_windows');
    const started = performance.now();
    assert.equal((await openDays('tarot-solo', dayAt(1), dayAt(180))).length, 60);
    const elapsed = performance.now() - started;
    assert.ok(elapsed < 1000, `${Math.round(elapsed)} ms`);
  });
});
