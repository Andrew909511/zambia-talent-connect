import { test } from 'node:test';
import assert from 'node:assert/strict';

// Run with: bun --env-file=.env test src/lib/public-discovery.integration.test.mjs
const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
assert.ok(url && key, 'Public application configuration is required');
const headers = { apikey: key, 'Content-Type': 'application/json' };
const call = (path, body) => fetch(`${url}/rest/v1/${path}`, { method: body ? 'POST' : 'GET', headers, ...(body ? { body: JSON.stringify(body) } : {}) });

async function workers() {
  const res = await call('rpc/list_workers', {});
  assert.equal(res.status, 200, 'Anonymous public worker discovery must succeed');
  const rows = await res.json();
  assert.ok(Array.isArray(rows));
  assert.ok(rows.length > 0, 'Existing public workers must remain discoverable');
  return rows;
}

test('A visitor without an account can discover real worker IDs', async () => {
  const rows = await workers();
  assert.ok(rows.every((row) => typeof row.id === 'string' && typeof row.full_name === 'string'));
});

test('Public worker data excludes phone and private account fields', async () => {
  const rows = await workers();
  const allowed = new Set(['id', 'full_name', 'location', 'skills', 'province', 'district', 'town', 'created_at', 'about', 'experience']);
  for (const row of rows) assert.ok(Object.keys(row).every((field) => allowed.has(field)), 'Only public profile fields may be returned');
});

test('Signed-out visitors can read a public worker’s provided phone number', async () => {
  const rows = await workers();
  let foundPhone = false;
  for (const worker of rows) {
    const res = await call('rpc/get_worker_contact', { _worker_id: worker.id });
    assert.equal(res.status, 200, 'Public worker contact must not require sign-in');
    const phone = await res.json();
    assert.ok(phone === null || typeof phone === 'string');
    if (phone) foundPhone = true;
  }
  assert.ok(foundPhone, 'Existing public workers with provided phone numbers must be contactable');
});

test('Signed-out visitors cannot read contact details for non-public workers', async () => {
  const res = await call('rpc/get_worker_contact', { _worker_id: '00000000-0000-4000-8000-000000000000' });
  assert.equal(res.status, 200);
  assert.equal(await res.json(), null, 'A worker outside public discovery must not expose a phone number');
});

test('Anonymous visitors cannot add work to someone else’s profile', async () => {
  const [worker] = await workers();
  const res = await call('work_showcase', { worker_id: worker.id, description: 'Forbidden anonymous write', is_public: true });
  assert.ok([401, 403].includes(res.status), 'Showcase creation requires an authenticated worker owner');
});

test('Anonymous visitors cannot apply for jobs', async () => {
  const res = await call('applications', { job_id: '00000000-0000-4000-8000-000000000000', message: 'Forbidden anonymous application' });
  assert.ok([401, 403].includes(res.status), 'Job applications require sign-in');
});
