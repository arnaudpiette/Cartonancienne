// Faux Supabase pour les tests navigateur : réponses fixées par POST /__state, appels d’écriture relus par GET /__calls.
// Il ne vérifie aucun droit ni aucune règle SQL : c’est le rôle de tests/booking-db.test.mjs.
import { createServer } from 'node:http';

const initial = () => ({ days: { 'tarot-solo': [], 'roue-astrologique': [] }, daysError: false, tablesError: false, windows: [], appointments: [], rpcError: null });
let state = initial(); let calls = [];
const user = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'admin@example.test', app_metadata: { role: 'admin' }, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const session = () => {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  return { access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, exp: expires_at, role: 'authenticated' })}.c2lnbmF0dXJl`, token_type: 'bearer', expires_in: 3600, expires_at, refresh_token: 'refresh', user };
};

createServer(async (request, response) => {
  let raw = ''; for await (const chunk of request) raw += chunk;
  const url = new URL(request.url, 'http://stub'); const path = url.pathname;
  const send = (body, status = 200, headers = {}) => { response.writeHead(status, { 'Content-Type': 'application/json', ...headers }); response.end(request.method === 'HEAD' ? undefined : JSON.stringify(body)); };
  if (path === '/health') return send({ ready: true });
  if (path === '/__state') { state = { ...initial(), ...JSON.parse(raw) }; calls = []; return send({}); }
  if (path === '/__calls') return send(calls);
  if (path === '/auth/v1/token') return send(session());
  if (path === '/auth/v1/user') return send(user);
  if (path === '/rest/v1/rpc/public_available_days') {
    return state.daysError ? send({ message: 'panne simulée', code: 'XX000' }, 500) : send((state.days[JSON.parse(raw).p_service_slug] ?? []).map(day => ({ day })));
  }
  if (path.startsWith('/rest/v1/rpc/')) {
    calls.push({ fn: path.split('/').pop(), args: JSON.parse(raw) });
    return state.rpcError ? send({ message: state.rpcError, code: 'P0001' }, 400) : send(null);
  }
  if (state.tablesError && path === '/rest/v1/availability_windows') return send({ message: 'panne simulée' }, 500);
  const rows = path === '/rest/v1/availability_windows' ? state.windows : path === '/rest/v1/appointments' ? state.appointments : [];
  return send(rows, 200, { 'Content-Range': `${rows.length ? `0-${rows.length - 1}` : '*'}/${rows.length}` });
}).listen(55434, '127.0.0.1');
