import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

test('build produces pages, sitemap, kit files and keeps premium out of dist', () => {
  fs.mkdirSync('test/tmp', { recursive: true });
  const jobs = [];
  for (let i = 0; i < 30; i++) jobs.push({ ats: 'greenhouse', slug: 'acme' + (i % 3), id: String(i), title: 'DevOps Engineer ' + i, location: 'Remote', url: 'https://x/' + i, posted: '2026-12-10' });
  const companies = JSON.parse(fs.readFileSync('config/companies.json', 'utf8'));
  const fake = jobs.map((j, i) => ({ ...j, ats: companies[i % 3].ats, slug: companies[i % 3].slug }));
  fs.writeFileSync('test/tmp/jobs.json', JSON.stringify({ fetched_at: '2026-12-14T06:00:00Z', boards: 3, jobs: fake }));
  execFileSync('node', ['scripts/build.mjs'], { env: { ...process.env, DATA: 'test/tmp/jobs.json' } });
  for (const f of ['index.html', 'premium/index.html', 'about/index.html', 'roles/devops-sre/index.html', 'sitemap.xml', 'robots.txt', 'count.js', 'samples/devops-sre.csv']) assert.ok(fs.existsSync('dist/' + f), f);
  const home = fs.readFileSync('dist/index.html', 'utf8');
  assert.match(home, /rel="canonical"/);
  assert.match(home, /application\/ld\+json/);
  assert.match(home, /data-key="hiring-signals"/);
  assert.ok(fs.readdirSync('dist').some((f) => /^[0-9a-f]{32}\.txt$/.test(f)));
  assert.ok(!fs.existsSync('dist/premium/all.csv') && !fs.existsSync('dist/all.csv'));
  assert.ok(fs.existsSync('premium/devops-sre.csv'));
  const sample = fs.readFileSync('dist/samples/devops-sre.csv', 'utf8').trim().split('\r\n');
  assert.ok(sample.length <= 11);
  fs.rmSync('test/tmp', { recursive: true });
});

test('buy link appears only when payments are configured', () => {
  const p = JSON.parse(fs.readFileSync('config/payment.json', 'utf8'));
  const html = fs.readFileSync('dist/premium/index.html', 'utf8');
  if (p.enabled && /^https:\/\//.test(p.checkoutUrl)) {
    assert.ok(html.includes(`href="${p.checkoutUrl}"`), 'checkout link on premium page');
  } else {
    assert.ok(!html.includes('Buy now</a>'), 'no buy button while payments are off');
    assert.ok(html.includes('Join the waitlist'));
  }
});
