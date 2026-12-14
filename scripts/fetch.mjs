// Fetches all configured public job boards and writes data/jobs.json (raw, normalized, not published).
import fs from 'node:fs';
import { fetchers, pool } from './ats.mjs';

const companies = JSON.parse(fs.readFileSync('config/companies.json', 'utf8'));
const results = await pool(companies, 6, async (c) => {
  const jobs = await fetchers[c.ats](c.slug);
  return { c, jobs };
});
const jobs = [];
let ok = 0;
for (const { c, jobs: list } of results) {
  if (!list) { console.warn(`skip ${c.ats}/${c.slug}: no response`); continue; }
  ok++;
  for (const j of list) if (j.title && j.url) jobs.push({ ...j, ats: c.ats, slug: c.slug });
}
if (ok < companies.length * 0.5) { console.error(`only ${ok}/${companies.length} boards responded; refusing to publish`); process.exit(1); }
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/jobs.json', JSON.stringify({ fetched_at: new Date().toISOString(), boards: ok, jobs }));
console.log(`${jobs.length} jobs from ${ok}/${companies.length} boards`);
