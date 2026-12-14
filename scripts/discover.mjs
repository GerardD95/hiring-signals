// One-off / occasional: probes candidate company slugs on all three ATS and keeps the board with most jobs.
// Usage: node scripts/discover.mjs config/candidates.txt  -> writes config/companies.json
import fs from 'node:fs';
import { fetchers, pool } from './ats.mjs';

const names = [...new Set(fs.readFileSync(process.argv[2] || 'config/candidates.txt', 'utf8').split(/\s+/).map((s) => s.replace(/_/g, '').toLowerCase()).filter(Boolean))];
const existing = fs.existsSync('config/companies.json') ? JSON.parse(fs.readFileSync('config/companies.json', 'utf8')) : [];
const known = new Set(existing.map((c) => c.slug));

const found = await pool(names.filter((n) => !known.has(n)), 8, async (slug) => {
  let best = null;
  for (const ats of Object.keys(fetchers)) {
    const jobs = await fetchers[ats](slug);
    if (jobs && jobs.length && (!best || jobs.length > best.n)) best = { ats, n: jobs.length, name: jobs[0].company };
  }
  return best ? { slug, ats: best.ats, name: best.name || slug, n: best.n } : null;
});
const prettify = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const merged = [...existing, ...found.filter(Boolean).filter((c) => c.n >= 3).map((c) => ({ slug: c.slug, ats: c.ats, name: c.name === c.slug ? prettify(c.slug) : c.name }))];
merged.sort((a, b) => a.slug.localeCompare(b.slug));
fs.writeFileSync('config/companies.json', JSON.stringify(merged, null, 1) + '\n');
console.log(`kept ${merged.length} boards (${found.filter(Boolean).length} new of ${names.length} candidates)`);
