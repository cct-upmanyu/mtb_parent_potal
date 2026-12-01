'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createCorsMiddleware } = require('../src/middleware/cors');

function invoke(middleware, origin, method = 'OPTIONS') {
  const headers = {};
  let nextCalled = false;
  let statusCode;
  let responseBody;
  const req = { method, get: name => name.toLowerCase() === 'origin' ? origin : undefined };
  const res = {
    set(name, value) { headers[name.toLowerCase()] = value; return this; },
    sendStatus(code) { statusCode = code; return this; },
    status(code) { statusCode = code; return this; },
    json(body) { responseBody = body; return this; },
  };
  middleware(req, res, () => { nextCalled = true; });
  return { headers, nextCalled, statusCode, responseBody };
}

test('CORS preflight allows only exact origins configured in ALLOWED_ORIGINS', () => {
  const middleware = createCorsMiddleware('https://portal.example, http://localhost:3001');
  const accepted = invoke(middleware, 'https://portal.example');
  assert.equal(accepted.statusCode, 204);
  assert.equal(accepted.headers['access-control-allow-origin'], 'https://portal.example');
  assert.equal(accepted.headers['access-control-allow-credentials'], 'true');
  assert.equal(accepted.headers['access-control-allow-headers'], 'Content-Type, Authorization, X-Portal-Session, X-MTB-Bootstrap-Secret, Idempotency-Key');
  assert.match(accepted.headers['access-control-allow-methods'], /DELETE/);

  const denied = invoke(middleware, 'https://other.example');
  assert.equal(denied.statusCode, 403);
  assert.equal(denied.responseBody.reason, 'ORIGIN_NOT_ALLOWED');
  assert.equal(denied.headers['access-control-allow-origin'], undefined);
  assert.notEqual(denied.headers['access-control-allow-origin'], '*');
});

test('CORS middleware passes through non-preflight requests from allowed origins', () => {
  const middleware = createCorsMiddleware('https://portal.example');
  const actual = invoke(middleware, 'https://portal.example', 'GET');
  assert.equal(actual.headers['access-control-allow-origin'], 'https://portal.example');
  assert.equal(actual.headers.vary, 'Origin');
  assert.equal(actual.headers['access-control-allow-credentials'], 'true');
  assert.equal(actual.nextCalled, true);
});
