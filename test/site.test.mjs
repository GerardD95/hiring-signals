import test from 'node:test';
import assert from 'node:assert/strict';
import { roleOf, regionOf } from '../scripts/roles.mjs';
import { buildLeads, toCsv } from '../scripts/leads.mjs';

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
  assert.ok(csv.split('\r\n')[0].startsWith('company,role_category'));
});
