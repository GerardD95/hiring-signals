import test from 'node:test';
import assert from 'node:assert/strict';
import { roleOf, regionOf } from '../scripts/roles.mjs';
import { buildLeads, toCsv } from '../scripts/leads.mjs';
import { applySeen } from '../scripts/seen.mjs';

test('roleOf classifies and avoids aerospace false positives', () => {
  assert.equal(roleOf({ title: 'Senior Site Reliability Engineer' }), 'devops-sre');
  assert.equal(roleOf({ title: 'Avionics Reliability Engineer' }), null);
  assert.equal(roleOf({ title: 'Security Software Engineer' }), 'security');
  assert.equal(roleOf({ title: 'Account Executive, Mid-Market' }), 'sales');
  assert.equal(roleOf({ title: 'Product Designer' }), 'design');
  assert.equal(roleOf({ title: 'Backend Engineer' }), 'software-engineering');
});

test('regionOf', () => {
  assert.equal(regionOf('Remote - EMEA'), 'Remote');
  assert.equal(regionOf('London, UK'), 'Europe');
  assert.equal(regionOf('Austin, TX'), 'North America');
});

const now = Date.parse('2026-12-14T00:00:00Z');
const companies = [{ slug: 'acme', ats: 'greenhouse', name: 'Acme' }];
const job = (title, posted, id) => ({ ats: 'greenhouse', slug: 'acme', title, posted, id, url: 'https://x/' + id, location: 'Berlin, Germany' });

test('buildLeads groups per company and role, flags signal', () => {
  const l = buildLeads([job('DevOps Engineer', '2026-12-12', 1), job('SRE', '2026-11-01', 2), job('SRE II', '2026-10-01', 3), job('Sales Manager', '2026-10-01', 4)], companies, now);
  const dev = l.find((x) => x.role === 'devops-sre');
  assert.equal(dev.open_roles, 3);
  assert.equal(dev.signal, 'New this week');
  assert.equal(l.find((x) => x.role === 'sales').signal, 'Single opening');
  assert.equal(dev.company_open_roles, 4);
});

test('toCsv escapes quotes, commas and formula injection', () => {
  const l = buildLeads([job('=HYPERLINK("x"), DevOps', '2026-12-12', 1)], companies, now);
  const csv = toCsv(l);
  assert.match(csv, /"'=HYPERLINK\(""x""\), DevOps"/);
  assert.ok(csv.split('\r\n')[0].startsWith('\uFEFFcompany,role_category'));
});

test('applySeen: first run is a baseline, later names are new for 7 days, returns after 60 days count as new', () => {
  const lead = (k) => ({ key: k });
  let a = [lead('greenhouse:acme|sales')];
  let st = applySeen(a, null, '2026-12-14');
  assert.equal(a[0].first_seen, '2026-12-14'); assert.equal(a[0].is_new, false);
  let b = [lead('greenhouse:acme|sales'), lead('greenhouse:acme|design')];
  st = applySeen(b, st, '2026-12-21');
  assert.equal(b[0].first_seen, '2026-12-14'); assert.equal(b[0].is_new, false);
  assert.equal(b[1].first_seen, '2026-12-21'); assert.equal(b[1].is_new, true);
  let c = [lead('greenhouse:acme|design')];
  st = applySeen(c, st, '2026-12-28');
  assert.equal(c[0].is_new, false, 'not new after 7 days');
  let d = [lead('greenhouse:acme|sales')];
  st = applySeen(d, st, '2027-03-01');
  assert.equal(d[0].first_seen, '2027-03-01'); assert.equal(d[0].is_new, true);
  assert.equal(Object.keys(st.seen).length, 1, 'beta unseen for 60+ days is forgotten');
});

test('applySeen: a newly covered board is baseline, a new role at a known board is new', () => {
  let st = applySeen([{ key: 'greenhouse:acme|sales' }], null, '2026-12-14');
  const x = [{ key: 'greenhouse:acme|sales' }, { key: 'greenhouse:acme|design' }, { key: 'ashby:newco|sales' }];
  st = applySeen(x, st, '2026-12-21');
  assert.equal(x[1].is_new, true, 'new role category at a known board');
  assert.equal(x[2].is_new, false, 'board added by discovery is not a new hiring company');
  const y = [{ key: 'ashby:newco|sales' }, { key: 'ashby:newco|design' }];
  applySeen(y, st, '2026-12-28');
  assert.equal(y[0].is_new, false); assert.equal(y[1].is_new, true, 'later new role at that board is new');
});

test('buildLeads: one row per company and role across boards; posting links are https', () => {
  const cos = [{ slug: 'acme', ats: 'greenhouse', name: 'Acme' }, { slug: 'acme', ats: 'ashby', name: 'Acme ' }];
  const l = buildLeads([
    { ats: 'greenhouse', slug: 'acme', title: 'Sales Manager', posted: '2026-12-12', id: 1, url: 'http://acme.com/jobs/1', location: 'Berlin' },
    { ats: 'ashby', slug: 'acme', title: 'Account Executive', posted: '2026-12-10', id: 2, url: 'https://x/2', location: 'Berlin' },
    { ats: 'ashby', slug: 'acme', title: 'Sales Director', posted: '2026-12-09', id: 3, url: 'jobs/3', location: 'Berlin' },
  ], cos, now);
  const sales = l.filter((x) => x.role === 'sales');
  assert.equal(sales.length, 1);
  assert.equal(sales[0].open_roles, 2);
  assert.match(sales[0].newest_url, /^https:\/\//);
  const g = buildLeads([{ ats: 'greenhouse', slug: 'acme', title: 'Sales Manager', posted: '2026-12-12', id: 1, url: 'http://acme.com/jobs/1', location: 'Berlin' }], cos, now);
  assert.equal(g[0].newest_url, 'https://acme.com/jobs/1');
});
