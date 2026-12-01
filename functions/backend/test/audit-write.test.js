'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { writeAuditEvent } = require('../src/audit/write');

test('audit writer caps user agent at the Data Store limit of 255 characters', async () => {
  let inserted;
  const req = {
    auth: { userId: '76125000000000001', role: 'Super Admin' },
    ip: '127.0.0.1',
    get: name => name === 'user-agent' ? 'x'.repeat(500) : '',
    catalyst: { datastore: () => ({ table: name => ({ insertRow: async row => { assert.equal(name, 'audit_log'); inserted = row; } }) }) },
  };
  await writeAuditEvent(req, { action: 'test.write', entityType: 'test', entityId: '1' });
  assert.equal(inserted.user_agent.length, 255);
});
