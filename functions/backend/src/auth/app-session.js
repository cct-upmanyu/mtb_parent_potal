'use strict';

const { createHmac, createHash, randomBytes, timingSafeEqual, pbkdf2 } = require('node:crypto');
const { promisify } = require('node:util');

const pbkdf2Async = promisify(pbkdf2);
const PASSWORD_ITERATIONS = 600_000;
const PASSWORD_BYTES = 32;
const PASSWORD_SALT_BYTES = 16;
const SESSION_SECONDS = 8 * 60 * 60;

function getSessionSecret(secret = process.env.MTB_AUTH_JWT_SECRET) {
  if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32) {
    const error = new Error('MTB_AUTH_JWT_SECRET must contain at least 32 UTF-8 bytes.');
    error.code = 'AUTH_CONFIG_MISSING';
    throw error;
  }
  return secret;
}

async function hashPassword(password) {
  const salt = randomBytes(PASSWORD_SALT_BYTES);
  const derived = await pbkdf2Async(String(password), salt, PASSWORD_ITERATIONS, PASSWORD_BYTES, 'sha256');
  return `pbkdf2-sha256$${PASSWORD_ITERATIONS}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

async function verifyPassword(password, encodedHash) {
  const [algorithm, roundsText, saltText, digestText, extra] = String(encodedHash || '').split('$');
  const rounds = Number(roundsText);
  if (algorithm !== 'pbkdf2-sha256' || extra !== undefined || !Number.isInteger(rounds) || rounds < PASSWORD_ITERATIONS || rounds > 1_000_000) return false;
  let salt;
  let expected;
  try { salt = Buffer.from(saltText, 'base64url'); expected = Buffer.from(digestText, 'base64url'); }
  catch { return false; }
  if (salt.length !== PASSWORD_SALT_BYTES || expected.length !== PASSWORD_BYTES) return false;
  const actual = await pbkdf2Async(String(password), salt, rounds, expected.length, 'sha256');
  return timingSafeEqual(actual, expected);
}

function signPart(value) { return Buffer.from(JSON.stringify(value)).toString('base64url'); }

function issueAppSession(account, secret, now = Date.now()) {
  const h = signPart({ alg: 'HS256', typ: 'JWT' });
  const p = signPart({ sub: String(account.ROWID), sv: Number(account.session_version || 0), iat: Math.floor(now / 1000), exp: Math.floor(now / 1000) + SESSION_SECONDS });
  const body = `${h}.${p}`;
  const signature = createHmac('sha256', getSessionSecret(secret)).update(body).digest('base64url');
  return { token: `${body}.${signature}`, expiresAt: new Date(now + SESSION_SECONDS * 1000).toISOString() };
}

function verifyAppSession(token, secret, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 4096) return null;
  const [h, p, signature, extra] = token.split('.');
  if (!h || !p || !signature || extra !== undefined) return null;
  const body = `${h}.${p}`;
  const expected = createHmac('sha256', getSessionSecret(secret)).update(body).digest();
  let actual;
  let header;
  let claims;
  try {
    actual = Buffer.from(signature, 'base64url');
    header = JSON.parse(Buffer.from(h, 'base64url').toString('utf8'));
    claims = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
  } catch { return null; }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  const nowSeconds = Math.floor(now / 1000);
  if (header?.alg !== 'HS256' || header?.typ !== 'JWT') return null;
  if (!/^\d{1,20}$/.test(String(claims?.sub || '')) || !Number.isInteger(claims?.sv)) return null;
  if (!Number.isInteger(claims?.iat) || !Number.isInteger(claims?.exp) || claims.iat > nowSeconds + 60 || claims.exp <= nowSeconds || claims.exp - claims.iat > SESSION_SECONDS) return null;
  return { userId: String(claims.sub), sessionVersion: claims.sv, expiresAt: new Date(claims.exp * 1000).toISOString() };
}

function createSetupToken() { return randomBytes(32).toString('base64url'); }
function hashSetupToken(token) { return createHash('sha256').update(String(token)).digest('hex'); }

function safeEqualText(left, right) {
  const a = Buffer.from(String(left || ''), 'utf8');
  const b = Buffer.from(String(right || ''), 'utf8');
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

module.exports = { PASSWORD_ITERATIONS, SESSION_SECONDS, getSessionSecret, hashPassword, verifyPassword, issueAppSession, verifyAppSession, createSetupToken, hashSetupToken, safeEqualText };
