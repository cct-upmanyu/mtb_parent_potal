'use strict';

const ROLES = Object.freeze(['Super Admin', 'Travel Manager', 'Accounts', 'Visa Officer', 'Parent', 'Guide']);

// This is the authoritative policy matrix. Add a permission here before exposing
// a matching staff UI control. Parent records still require a separate link check.
const PERMISSIONS = Object.freeze({
  dashboard: { read: ['Super Admin', 'Travel Manager', 'Accounts', 'Visa Officer', 'Parent'] },
  trips: { read: ['Super Admin', 'Travel Manager', 'Visa Officer'], create: ['Super Admin'], update: ['Super Admin', 'Travel Manager'], delete: ['Super Admin'], export: ['Super Admin', 'Travel Manager'] },
  students: { read: ['Super Admin', 'Travel Manager', 'Accounts', 'Visa Officer'], update: ['Super Admin', 'Travel Manager'], export: ['Super Admin', 'Travel Manager'] },
  contacts: { read: ['Super Admin', 'Travel Manager'], reveal: ['Super Admin', 'Travel Manager'], export: ['Super Admin'] },
  payments: { read: ['Super Admin', 'Accounts'], summary: ['Super Admin', 'Accounts', 'Travel Manager'], create: ['Super Admin', 'Accounts'], update: ['Super Admin', 'Accounts'], refund: ['Super Admin', 'Accounts'], reconcile: ['Super Admin', 'Accounts'], export: ['Super Admin', 'Accounts'] },
  documents: { read: ['Super Admin', 'Travel Manager', 'Visa Officer'], review: ['Super Admin', 'Travel Manager', 'Visa Officer'], upload: ['Super Admin', 'Travel Manager'], export: ['Super Admin', 'Travel Manager', 'Visa Officer'] },
  medical: { read: ['Super Admin', 'Travel Manager'] },
  visa: { read: ['Super Admin', 'Visa Officer'], update: ['Super Admin', 'Visa Officer'], export: ['Super Admin', 'Visa Officer'] },
  live: { read: ['Super Admin', 'Travel Manager'], create: ['Super Admin', 'Travel Manager'], update: ['Super Admin', 'Travel Manager'] },
  gallery: { read: ['Super Admin', 'Travel Manager'], create: ['Super Admin', 'Travel Manager'], update: ['Super Admin', 'Travel Manager'], delete: ['Super Admin', 'Travel Manager'] },
  announcements: { read: ['Super Admin', 'Travel Manager'], create: ['Super Admin', 'Travel Manager'], update: ['Super Admin', 'Travel Manager'] },
  incidents: { read: ['Super Admin', 'Travel Manager'], create: ['Super Admin', 'Travel Manager'], update: ['Super Admin', 'Travel Manager'] },
  support: { read: ['Super Admin', 'Travel Manager'], update: ['Super Admin', 'Travel Manager'] },
  audit: { read: ['Super Admin'], export: ['Super Admin'] },
  staff: { read: ['Super Admin'], create: ['Super Admin'], update: ['Super Admin'], delete: ['Super Admin'] },
  settings: { read: ['Super Admin'], update: ['Super Admin'] },
  parentPreview: { read: ['Super Admin', 'Travel Manager'] },
});

function can(role, action, resource) {
  return Boolean(PERMISSIONS[resource]?.[action]?.includes(role));
}

module.exports = { ROLES, PERMISSIONS, can };
