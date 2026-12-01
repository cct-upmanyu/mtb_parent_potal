'use strict';

const PORTAL_USERS_TABLE_ID = 76125000000061002;

function escapeSql(value) { return String(value).replace(/'/g, "''"); }

async function lookupPortalUser(catalystApp, authUserId) {
  const id = String(authUserId ?? '');
  if (!/^\d{1,20}$/.test(id)) return null;
  const rows = await catalystApp.zcql().executeZCQLQuery(
    `SELECT * FROM Portal_Users WHERE auth_user_id = '${escapeSql(id)}' LIMIT 1`
  );
  const row = rows?.[0]?.Portal_Users ?? rows?.[0]?.portal_users ?? rows?.[0] ?? null;
  if (!row) return null;
  return {
    id: String(row.ROWID ?? ''),
    authUserId: String(row.auth_user_id ?? ''),
    fullName: String(row.full_name ?? ''),
    email: String(row.email ?? ''),
    userRole: String(row.user_role ?? ''),
    accountStatus: String(row.account_status ?? ''),
    lastLogin: row.last_login ?? null,
    row,
  };
}

module.exports = { PORTAL_USERS_TABLE_ID, lookupPortalUser };
