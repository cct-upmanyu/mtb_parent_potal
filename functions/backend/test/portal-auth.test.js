'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createPortalAuthRouter } = require('../src/auth/portal-routes');
const { requireAuth, requireRole, errorHandler } = require('../src/auth/middleware');
const { hashPassword, issueAppSession, verifyAppSession } = require('../src/auth/app-session');
const { createEmailDelivery } = require('../src/auth/email-delivery');

const priorSecret = process.env.MTB_AUTH_JWT_SECRET;
process.env.MTB_AUTH_JWT_SECRET = 'unit-test-secret-with-at-least-32-bytes';
test.after(() => { if (priorSecret === undefined) delete process.env.MTB_AUTH_JWT_SECRET; else process.env.MTB_AUTH_JWT_SECRET = priorSecret; });

function fakeCatalyst(seed = []) {
  const state = { rows: seed.map(row => ({ ...row })), writes: [] };
  const catalyst = {
    state,
    zcql: () => ({ executeZCQLQuery: async query => {
      const table = query.match(/FROM\s+(\w+)/i)?.[1];
      if (table === 'parents') return [{ parents: { ROWID: '94', user_id: '72' } }];
      if (table !== 'Portal_Credentials') throw new Error(`unexpected table ${table}`);
      let rows = state.rows;
      const email = query.match(/email\s*=\s*'((?:''|[^'])*)'/i)?.[1]?.replace(/''/g, "'");
      const rowid = query.match(/ROWID\s*=\s*(\d+)/i)?.[1];
      if (email !== undefined) rows = rows.filter(row => row.email === email);
      if (rowid) rows = rows.filter(row => String(row.ROWID) === rowid);
      const offset = Number(query.match(/LIMIT\s+(\d+)\s*,\s*(\d+)/i)?.[1] || 0);
      const limit = Number(query.match(/LIMIT\s+(?:(\d+)\s*,\s*)?(\d+)/i)?.[2] || 500);
      return rows.slice(offset, offset + limit).map(row => ({ Portal_Credentials: { ...row } }));
    } }),
    datastore: () => ({ table: () => ({
      insertRow: async row => { const inserted = { ...row, ROWID: String(100 + state.rows.length) }; state.rows.push(inserted); state.writes.push({ type: 'insert', row: inserted }); return inserted; },
      updateRow: async patch => { const at = state.rows.findIndex(row => String(row.ROWID) === String(patch.ROWID)); if (at < 0) throw new Error('not found'); state.rows[at] = { ...state.rows[at], ...patch }; state.writes.push({ type: 'update', row: patch }); return state.rows[at]; },
    }) }),
  };
  return catalyst;
}
async function serverFor(t, catalyst) {
  const app = express(); app.use(express.json()); app.use((req, _res, next) => { req.catalyst = catalyst; next(); });
  app.use('/', createPortalAuthRouter()); app.get('/protected', requireAuth(), requireRole('Guide'), (_req, res) => res.json({ ok: true })); app.get('/parent-protected', requireAuth(), requireRole('Parent'), (req, res) => res.json({ profileId: req.auth.profileId })); app.use(errorHandler);
  const server = await new Promise(resolve => { const listener = app.listen(0, '127.0.0.1', () => resolve(listener)); });
  t.after(() => server.close()); return `http://127.0.0.1:${server.address().port}`;
}
async function activeGuide(extra = {}) {
  return { ROWID: '72', email: 'guide@example.com', full_name: 'Guide Person', user_role: 'Guide', account_status: 'Active', session_version: 0, failed_attempts: 0, password_hash: await hashPassword('a-strong-password-123'), ...extra };
}

test('custom credential hash and app session verify; tampered or expired sessions fail', async () => {
  const account = { ROWID: '72', session_version: 3 };
  const session = issueAppSession(account);
  assert.equal(verifyAppSession(session.token).userId, '72');
  assert.equal(verifyAppSession(`${session.token}x`), null);
  assert.equal(verifyAppSession(session.token, undefined, Date.now() + 9 * 60 * 60 * 1000), null);
  assert.equal(await require('../src/auth/app-session').verifyPassword('a-strong-password-123', await hashPassword('a-strong-password-123')), true);
  assert.equal(await require('../src/auth/app-session').verifyPassword('wrong-password', await hashPassword('a-strong-password-123')), false);
});

test('email delivery interface stays disabled until a provider adapter is supplied', async () => {
  const disabled = createEmailDelivery();
  assert.equal(disabled.configured, false);
  assert.deepEqual(await disabled.send({ to: 'parent@example.com' }), { sent: false, reason: 'provider_not_configured' });
  const delivered = [];
  const enabled = createEmailDelivery({ send: async message => delivered.push(message) });
  assert.equal(enabled.configured, true);
  assert.deepEqual(await enabled.send({ to: 'parent@example.com' }), { sent: true });
  assert.equal(delivered.length, 1);
});

test('custom login issues app session; check-role and guarded route verify the stored account and role', async t => {
  const catalyst = fakeCatalyst([await activeGuide()]); const base = await serverFor(t, catalyst);
  const login = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'GUIDE@example.com', password: 'a-strong-password-123' }) });
  assert.equal(login.status, 200); const data = (await login.json()).data;
  assert.equal(data.redirect, '/guide'); assert.match(data.token, /^ey/);
  const headers = { 'X-Portal-Session': data.token };
  assert.equal((await fetch(`${base}/check-role`, { headers })).status, 200);
  assert.equal((await fetch(`${base}/protected`, { headers })).status, 200);
  assert.equal(catalyst.state.rows[0].last_login.includes(':'), true);
  assert.equal(catalyst.state.writes.some(write => write.row.password_hash), false);
});

test('Parent session resolves the associated parent Data Store profile and redirects to /app', async t => {
  const parent = { ROWID: '82', email: 'parent@example.com', full_name: 'Parent Person', user_role: 'Parent', account_status: 'Active', session_version: 0, password_hash: await hashPassword('a-strong-password-123') };
  const base = await serverFor(t, fakeCatalyst([parent]));
  const response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: parent.email, password: 'a-strong-password-123' }) });
  assert.equal(response.status, 200); const result = (await response.json()).data;
  assert.equal(result.redirect, '/app');
  const profile = await fetch(`${base}/parent-protected`, { headers: { 'X-Portal-Session': result.token } });
  assert.deepEqual(await profile.json(), { profileId: '94' });
});

test('custom login rejects bad credentials and Pending/Inactive accounts distinctly', async t => {
  const pending = await activeGuide({ account_status: 'Pending' });
  const inactive = await activeGuide({ ROWID: '73', email: 'inactive@example.com', account_status: 'Inactive' });
  const base = await serverFor(t, fakeCatalyst([pending, inactive]));
  const login = async email => fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'a-strong-password-123' }) });
  assert.equal((await login('guide@example.com')).status, 403);
  assert.equal((await login('inactive@example.com')).status, 403);
  const bad = await login('missing@example.com'); assert.equal(bad.status, 401);
  assert.equal((await bad.json()).error.code, 'INVALID_CREDENTIALS');
});

test('five wrong passwords lock an account for 15 minutes with the generic response; success resets counters', async t => {
  const account = await activeGuide(); const catalyst = fakeCatalyst([account]); const base = await serverFor(t, catalyst);
  const login = password => fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: account.email, password }) });
  let firstError;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const response = await login('wrong-password');
    assert.equal(response.status, 401);
    const payload = await response.json();
    assert.equal(payload.error.code, 'INVALID_CREDENTIALS');
    if (!firstError) firstError = payload.error.message;
    assert.equal(payload.error.message, firstError);
    assert.equal(catalyst.state.rows[0].failed_attempts, attempt);
  }
  const lockedUntil = catalyst.state.rows[0].locked_until;
  assert.match(lockedUntil, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}:\d{3}$/);
  assert.ok(Date.parse(lockedUntil.replace(' ', 'T').replace(/:(\d{3})$/, '.$1Z')) > Date.now());
  const blocked = await login('a-strong-password-123');
  assert.equal(blocked.status, 401);
  assert.equal((await blocked.json()).error.message, firstError);
  assert.equal(catalyst.state.rows[0].failed_attempts, 5);

  catalyst.state.rows[0].locked_until = '';
  const success = await login('a-strong-password-123');
  assert.equal(success.status, 200);
  assert.equal(catalyst.state.rows[0].failed_attempts, 0);
  assert.equal(catalyst.state.rows[0].locked_until, '');
});

test('session role is rechecked against the live Data Store row and account status', async t => {
  const account = await activeGuide(); const catalyst = fakeCatalyst([account]); const base = await serverFor(t, catalyst);
  const token = issueAppSession(account).token; const headers = { 'X-Portal-Session': token };
  assert.equal((await fetch(`${base}/protected`, { headers })).status, 200);
  catalyst.state.rows[0].user_role = 'Parent';
  assert.equal((await fetch(`${base}/protected`, { headers })).status, 403);
  catalyst.state.rows[0].user_role = 'Guide'; catalyst.state.rows[0].account_status = 'Inactive';
  assert.equal((await fetch(`${base}/check-role`, { headers })).status, 403);
  assert.equal((await fetch(`${base}/protected`)).status, 401);
});

test('one-time bootstrap creates the first Super Admin, refuses repeats, and emits only a setup token', async t => {
  const old = process.env.MTB_AUTH_BOOTSTRAP_SECRET; process.env.MTB_AUTH_BOOTSTRAP_SECRET = 'bootstrap-secret';
  t.after(() => { if (old === undefined) delete process.env.MTB_AUTH_BOOTSTRAP_SECRET; else process.env.MTB_AUTH_BOOTSTRAP_SECRET = old; });
  const catalyst = fakeCatalyst(); const base = await serverFor(t, catalyst);
  const request = () => fetch(`${base}/auth/bootstrap-admin`, { method: 'POST', headers: { 'content-type': 'application/json', 'X-MTB-Bootstrap-Secret': 'bootstrap-secret' }, body: JSON.stringify({ email: 'admin@example.com', full_name: 'First Admin' }) });
  const first = await request(); assert.equal(first.status, 201); const data = (await first.json()).data;
  assert.ok(data.setup_token); assert.equal(catalyst.state.rows[0].password_hash, '');
  const setPassword = () => fetch(`${base}/auth/set-password`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: data.setup_token, password: 'a-strong-password-123' }) });
  assert.equal((await setPassword()).status, 200);
  assert.equal((await setPassword()).status, 400);
  const signIn = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@example.com', password: 'a-strong-password-123' }) });
  assert.equal(signIn.status, 200);
  assert.equal((await request()).status, 409);
});
