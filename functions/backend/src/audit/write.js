'use strict';

function safeSummary(value) {
  if (value === undefined || value === null) return '';
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.slice(0, 4000);
}

async function writeAuditEvent(req, event) {
  if (!req.auth || !req.catalyst) throw new Error('An authenticated portal session and Catalyst Data Store context are required to write audit events.');
  const row = {
    actor_user_id: req.auth.userId,
    actor_role: req.auth.role,
    action: event.action,
    entity_type: event.entityType,
    entity_id: String(event.entityId ?? ''),
    before_summary: safeSummary(event.before),
    after_summary: safeSummary(event.after),
    ip_address: String(req.ip || '').slice(0, 100),
    user_agent: String(req.get('user-agent') || '').slice(0, 255),
    created_at: new Date().toISOString(),
  };
  return req.catalyst.datastore().table('audit_log').insertRow(row);
}

module.exports = { writeAuditEvent, safeSummary };
