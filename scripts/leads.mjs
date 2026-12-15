// Turns normalized job rows into company-level leads per role, and renders CSV.
import { ROLES, roleOf, regionOf } from './roles.mjs';
import { careersUrl } from './ats.mjs';

const DAY = 86400000;
// Postings on a company's own site are sometimes http://; serve https, and fall back to the board.
export const safeUrl = (u, fallback) => (/^https:\/\//i.test(u || '') ? u : /^http:\/\//i.test(u || '') ? 'https://' + u.slice(7) : fallback);
export const daysAgo = (iso, now) => (iso ? Math.floor((now - new Date(iso + 'T00:00:00Z')) / DAY) : null);

export function buildLeads(jobs, companies, now = Date.now()) {
  const meta = new Map(companies.map((c) => [`${c.ats}:${c.slug}`, c]));
  const groups = new Map();
  const totals = new Map();
  for (const j of jobs) {
    const key = `${j.ats}:${j.slug}`;
    totals.set(key, (totals.get(key) || 0) + 1);
    const role = roleOf(j);
    if (!role) continue;
    const g = `${key}|${role}`;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(j);
  }
  const leads = [];
  for (const [g, list] of groups) {
    const [key, role] = g.split('|');
    const c = meta.get(key);
    list.sort((a, b) => (b.posted || '').localeCompare(a.posted || ''));
    const newest = list[0];
    const age = daysAgo(newest.posted, now);
    const seenCity = new Set();
    const locs = [];
    for (const raw of list.flatMap((j) => (j.location || '').split(/;|\|/))) {
      const x = raw.trim(); const city = x.split(',')[0].trim().toLowerCase();
      if (!x || /^(hybrid|in-?office|distributed|on-?site)$/i.test(x) || seenCity.has(city)) continue;
      seenCity.add(city); locs.push(x);
    }
    const regions = [...new Set(list.map((j) => (j.remote ? 'Remote' : regionOf(j.location))))];
    leads.push({
      key: g, company: c.name, role, ats: c.ats,
      open_roles: list.length,
      newest_title: newest.title, newest_posted: newest.posted, days_ago: age,
      newest_url: safeUrl(newest.url, careersUrl(c.ats, c.slug)),
      titles: list.slice(0, 8).map((j) => j.title),
      locations: locs.slice(0, 8), regions,
      company_open_roles: totals.get(key),
      careers_url: careersUrl(c.ats, c.slug),
      signal: age !== null && age <= 7 ? 'New this week' : list.length >= 3 ? 'Team build-out' : list.length === 1 ? 'Single opening' : 'Active',
    });
  }
  // a company on two job boards: keep one row per company and role (the board with more openings)
  const best = new Map();
  for (const l of leads) {
    const k = `${l.company.trim().toLowerCase()}|${l.role}`;
    const cur = best.get(k);
    if (!cur || l.open_roles > cur.open_roles) best.set(k, l);
  }
  leads.length = 0; leads.push(...best.values());
  // freshest first, then more openings
  leads.sort((a, b) => (b.newest_posted || '').localeCompare(a.newest_posted || '') || b.open_roles - a.open_roles || a.company.localeCompare(b.company));
  return leads;
}

const esc = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; };
export const CSV_COLS = ['company', 'role_category', 'signal', 'open_roles_in_category', 'newest_role_title', 'newest_posted', 'newest_job_url', 'all_role_titles', 'locations', 'regions', 'company_total_open_roles', 'careers_page_url', 'ats_source', 'first_seen', 'new_since_last_week'];
export function toCsv(leads) {
  const roleName = Object.fromEntries(ROLES.map((r) => [r.id, r.name]));
  const rows = leads.map((l) => [l.company, roleName[l.role], l.signal, l.open_roles, l.newest_title, l.newest_posted, l.newest_url, l.titles.join('; '), l.locations.join('; '), l.regions.join('; '), l.company_open_roles, l.careers_url, l.ats, l.first_seen || '', l.is_new ? 'yes' : 'no']);
  // BOM so Excel opens accented company names correctly
  return '\uFEFF' + [CSV_COLS.join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n') + '\r\n';
}
