// Builds the static site into dist/ and the premium CSVs into premium/ (never published).
// Env: SITE_BASE (default /hiring-signals/, use / for Cloudflare), SITE_ORIGIN, DATA (data/jobs.json).
import fs from 'node:fs';
import path from 'node:path';
import { ROLES } from './roles.mjs';
import { buildLeads, toCsv, CSV_COLS } from './leads.mjs';
import { loadSeen, applySeen, saveSeen } from './seen.mjs';

const BASE = process.env.SITE_BASE || '/hiring-signals/';
const ORIGIN = process.env.SITE_ORIGIN || 'https://gerardd95.github.io';
const SLUG = 'hiring-signals';
const REPO = 'https://github.com/GerardD95/hiring-signals';
const FREE_ROWS = 25, SAMPLE_ROWS = 10;
const pay = JSON.parse(fs.readFileSync('config/payment.json', 'utf8'));
const companies = JSON.parse(fs.readFileSync('config/companies.json', 'utf8'));
const raw = JSON.parse(fs.readFileSync(process.env.DATA || 'data/jobs.json', 'utf8'));
const now = new Date(raw.fetched_at).getTime();
const updated = raw.fetched_at.slice(0, 10);

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = new Intl.NumberFormat('en-US');
const dateLong = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const rel = (iso) => { if (!iso) return 'n/a'; const d = Math.floor((now - new Date(iso + 'T00:00:00Z')) / 86400000); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? `${d} days ago` : `${Math.floor(d / 7)} weeks ago`; };
const url = (p = '') => ORIGIN + BASE + p;

const leads = buildLeads(raw.jobs, companies, now);
const SEEN = process.env.SEEN || (process.env.GITHUB_ACTIONS ? 'data/seen.json' : 'test/tmp/seen.local.json'); // only CI writes the committed state
const seenState = applySeen(leads, loadSeen(SEEN), updated);
saveSeen(SEEN, seenState);
const tracking = seenState.baseline < updated; // false on the first run: nothing can be "new" yet
const newNames = (list) => list.filter((l) => l.is_new).length;
const byRole = Object.fromEntries(ROLES.map((r) => [r.id, leads.filter((l) => l.role === r.id)]));
const roleName = Object.fromEntries(ROLES.map((r) => [r.id, r.name]));
const newCount = (list) => list.filter((l) => l.signal === 'New this week').length;
const hiringCompanies = new Set(leads.map((l) => l.company)).size;
const roleJobs = leads.reduce((a, l) => a + l.open_roles, 0);
const stats = { updated, companies_hiring: hiringCompanies, open_roles: roleJobs, new_this_week: newCount(leads), new_to_list: tracking ? newNames(leads) : null, new_tracking_since: seenState.baseline, boards: raw.boards, lead_rows: leads.length };

const dist = 'dist';
fs.rmSync(dist, { recursive: true, force: true });
fs.rmSync('premium', { recursive: true, force: true });
const write = (p, c) => { fs.mkdirSync(path.dirname(path.join(dist, p)), { recursive: true }); fs.writeFileSync(path.join(dist, p), c); };

const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const nav = (cur) => `<nav aria-label="Main"><a href="${BASE}#roles"${cur === 'roles' ? ' aria-current="page"' : ''}>Roles</a><a href="${BASE}premium/"${cur === 'premium' ? ' aria-current="page"' : ''}>Premium</a><a href="${BASE}about/"${cur === 'about' ? ' aria-current="page"' : ''}>How it works</a></nav>`;

function page({ path: p, title, desc, body, cur, jsonld = [], noindex = false }) {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url(p)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:url" content="${url(p)}">
<meta name="theme-color" content="#1740f5">
<link rel="icon" href="${BASE}favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${BASE}style.css">
${jsonld.map(ld).join('\n')}
</head><body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap"><a class="logo" href="${BASE}"><span class="mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>hiring signals</a>${nav(cur)}</div></header>
<main id="main">${body}</main>
<footer><div class="wrap"><p><b>hiring signals</b>: lead lists from public job boards (Greenhouse, Lever, Ashby). Data refreshed weekly, last on ${dateLong(updated)}. No contact data, no personal data.</p>
<p><a href="${BASE}about/">How it works</a> · <a href="${BASE}premium/">Premium CSVs</a> · <a href="${REPO}">Source on GitHub</a> · <a href="${BASE}about/#privacy">Privacy</a> · <a href="${REPO}/issues/new?title=Report%3A%20">Report a problem</a> · Updated ${dateLong(updated)}</p></div></footer>
<script src="${BASE}count.js" data-key="${SLUG}" defer></script>
<script src="${BASE}app.js" defer></script>
</body></html>`;
  write(p + (p.endsWith('/') || p === '' ? 'index.html' : ''), html);
}

const sig = (l) => `<span class="badge${l.signal === 'New this week' ? ' new' : ''}">${esc(l.signal)}</span>`;
const where = (l) => esc(l.locations[0] || 'n/a') + (l.locations.length > 1 ? ` +${l.locations.length - 1}` : '');
function table(rows, { caption, withRole = false, id = '', blurred = 0, signal = true }) {
  const body = rows.map((l, i) => `<tr data-regions="${esc(l.regions.join('|'))}"><td class="mono">${i + 1}</td><td class="c-co" data-l="Company"><b>${esc(l.company)}</b></td>${withRole ? `<td class="c-cat" data-l="Category">${esc(roleName[l.role])}</td>` : ''}<td class="c-role" data-l="Role"><a href="${esc(l.newest_url)}" rel="noopener nofollow">${esc(l.newest_title)}</a></td><td class="c-open" data-l="Open roles"><b>${l.open_roles}</b> open</td><td class="c-where" data-l="Where">${where(l)}</td><td class="c-post" data-l="Posted"><time datetime="${l.newest_posted}" title="${l.newest_posted ? dateLong(l.newest_posted) : ''}">${rel(l.newest_posted)}</time></td>${signal ? `<td class="c-sig" data-l="Signal">${sig(l)}</td>` : ''}</tr>`).join('');
  const ghost = Array.from({ length: blurred }, (_, i) => `<tr class="blur" aria-hidden="true"><td class="mono">${rows.length + i + 1}</td><td data-l="Company">Locked company</td>${withRole ? '<td data-l="Category">Premium</td>' : ''}<td data-l="Role">Premium role title here</td><td data-l="Open roles">00 open</td><td data-l="Where">Premium</td><td data-l="Posted">today</td>${signal ? '<td data-l="Signal">Premium</td>' : ''}</tr>`).join('');
  return `<div class="scroll"><table class="sheet"${id ? ` id="${id}"` : ''}><caption>${esc(caption)}</caption><thead><tr><th class="mono">#</th><th>Company</th>${withRole ? '<th>Category</th>' : ''}<th>Role</th><th>Open roles</th><th>Where</th><th>Posted</th>${signal ? '<th>Signal</th>' : ''}</tr></thead><tbody>${body}${ghost}</tbody></table></div>`;
}

const ON = Boolean(pay.enabled && pay.checkoutUrl);
const PRICE = `${pay.currency === 'EUR' ? '€' : '$'}${pay.priceMonthly}`;
const payCta = (label, role) => ON
  ? `<a class="btn" href="${esc(pay.checkoutUrl)}" rel="noopener">${label}</a>`
  : `<a class="btn" href="${REPO}/issues/new?template=waitlist.yml&title=${encodeURIComponent('Waitlist: ' + (role || 'all roles'))}" rel="noopener">Join the waitlist (free)</a>`;
const payNote = ON ? `<p class="hint">${PRICE} per month, every role category, a new CSV in your Gumroad library every Monday. Cancel any time. Checkout and VAT handled by Gumroad.</p>` : `<p class="hint">Not on sale yet: pay only when it launches, the waitlist is one email. The waitlist is a public GitHub issue (free account needed). No payment is taken.</p>`;

// ---- role pages
for (const r of ROLES) {
  const list = byRole[r.id];
  const shown = list.slice(0, FREE_ROWS);
  const n = list.length, nNew = newCount(list), jobsN = list.reduce((a, l) => a + l.open_roles, 0);
  fs.mkdirSync('premium', { recursive: true });
  fs.writeFileSync(`premium/${r.id}.csv`, toCsv(list));
  write(`samples/${r.id}.csv`, toCsv(list.slice(0, SAMPLE_ROWS)));
  const title = `${n} companies hiring ${r.name} right now (free list, ${dateLong(updated)})`;
  const desc = `${n} companies with open ${r.name.toLowerCase()} roles on public job boards, ${nNew} new this week. Free preview and sample CSV, full weekly list available.`;
  page({
    path: `roles/${r.id}/`, title, desc, cur: 'roles',
    jsonld: [
      { '@context': 'https://schema.org', '@type': 'Dataset', name: `Companies hiring: ${r.name}`, description: desc, url: url(`roles/${r.id}/`), dateModified: updated, license: `${REPO}#data-and-terms`, isAccessibleForFree: true, creator: { '@type': 'Person', name: 'GerardD95' }, distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: url(`samples/${r.id}.csv`) }], keywords: [r.name, 'hiring signals', 'lead list'] },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Hiring signals', item: url() }, { '@type': 'ListItem', position: 2, name: r.name, item: url(`roles/${r.id}/`) }] },
    ],
    body: `<div class="wrap">
<p class="crumbs"><a href="${BASE}">Hiring signals</a> / ${esc(r.name)}</p>
<h1><mark>${fmt.format(n)}</mark> companies are hiring ${esc(r.name)} right now</h1>
<p class="lede">${esc(r.blurb)}. ${fmt.format(jobsN)} open roles across ${fmt.format(n)} companies, ${fmt.format(nNew)} posted in the last 7 days${tracking ? `, ${fmt.format(newNames(list))} companies new to this list since last week` : ''}. Updated ${dateLong(updated)}.</p>
<p><a class="btn" href="${BASE}samples/${r.id}.csv" download>Download free sample (${SAMPLE_ROWS} leads, CSV)</a></p>
<h2>Freshest ${shown.length} leads</h2>
<div class="regions" role="group" aria-label="Filter by region"><button type="button" class="chip" data-region="" aria-pressed="true">All</button><button type="button" class="chip" data-region="Remote" aria-pressed="false">Remote</button><button type="button" class="chip" data-region="Europe" aria-pressed="false">Europe</button><button type="button" class="chip" data-region="North America" aria-pressed="false">North America</button></div>
<div class="filter"><label for="row-filter" class="hint">Filter these rows (company, role, location)</label><br><input id="row-filter" type="search" autocomplete="off" placeholder="e.g. remote, London, Kubernetes"></div>
<p class="hint" id="filter-count" role="status" aria-live="polite"></p>
${table(shown, { caption: `Freshest ${shown.length} of ${n} companies hiring ${r.name}, newest posting first`, id: 'leads', blurred: n > shown.length ? 3 : 0 })}
${n > shown.length ? `<div class="callout"><h3><span class="badge pro">Premium</span> The other ${fmt.format(n - shown.length)} companies</h3>
<p>Full weekly CSV: every company, all role titles, locations and regions, direct posting links and careers pages, a first-seen date that flags companies new since last week, ready for your CRM. ${ON ? '' : `Planned price ${PRICE} per month for all roles.`}</p>${payCta(`Get the full list, ${PRICE}/month`, r.name)}${payNote}</div>` : ''}
<h2>Other roles</h2>
<ul class="chips">${ROLES.filter((x) => x.id !== r.id).map((x) => `<li><a href="${BASE}roles/${x.id}/">${esc(x.name)}</a></li>`).join('')}</ul>
<p class="hint">Source: public job boards the companies publish themselves. Each link goes to the company's own posting. No contact details are included.</p>
</div>`,
  });
}

// ---- search index (preview only: company + title)
const cIdx = new Map();
const sj = [];
const dates = (iso) => (iso ? Number(iso.replace(/-/g, '')) : 0);
const sm = new Map(companies.map((c) => [`${c.ats}:${c.slug}`, c.name]));
const { roleOf } = await import('./roles.mjs');
const rIdx = Object.fromEntries(ROLES.map((r, i) => [r.id, i]));
for (const j of raw.jobs) {
  const role = roleOf(j); if (!role) continue;
  const name = sm.get(`${j.ats}:${j.slug}`);
  if (!cIdx.has(name)) cIdx.set(name, cIdx.size);
  sj.push([cIdx.get(name), j.title, rIdx[role], dates(j.posted)]);
}
write('data/search.json', JSON.stringify({ c: [...cIdx.keys()], j: sj }));
write('data/summary.json', JSON.stringify({ ...stats, roles: ROLES.map((r) => ({ id: r.id, name: r.name, companies: byRole[r.id].length, new_this_week: newCount(byRole[r.id]), new_to_list: tracking ? newNames(byRole[r.id]) : null })) }, null, 1));

// ---- home
const top = ROLES.flatMap((r) => byRole[r.id].filter((l) => l.signal === 'New this week' && l.open_roles < 40).sort((a, b) => b.open_roles - a.open_roles).slice(0, 1)).sort((a, b) => b.open_roles - a.open_roles).slice(0, 8);
const faq = [
  ['Where does the data come from?', 'From the public job-board APIs that companies publish through Greenhouse, Lever and Ashby. Every lead links to the original posting. Nothing is scraped behind a login.'],
  ['Does it include contact emails?', 'No. Only company-level hiring data: company, role, location, posted date and links. That keeps it clean for GDPR and for your outreach tool to enrich.'],
  ['How fresh is it?', `Refreshed weekly by an automated job. Last refresh: ${dateLong(updated)}.`],
  ['How many companies are covered?', `${raw.boards} company job boards today, mostly tech and scale-ups. Coverage grows over time, and it is not every company.`],
  ['Is the full CSV for sale?', ON ? `Yes: ${PRICE} per month for every role category, as a membership on Gumroad. A new CSV lands in your Gumroad library every Monday; cancel any time. The free preview and sample CSVs stay free.` : 'Not yet. The free preview and sample CSVs are live. Join the waitlist on the Premium page and you will be told when full CSVs open.'],
];
page({
  path: '', cur: '', title: 'Companies hiring now: weekly lead lists by role | hiring signals',
  desc: `Find companies actively hiring a DevOps, security, data, sales or other role this week. ${fmt.format(hiringCompanies)} companies from public job boards. Free preview, no signup.`,
  jsonld: [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: 'hiring signals', url: url(), description: 'Weekly lead lists of companies actively hiring, from public job boards.' },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ],
  body: `<section class="hero"><div class="wrap">
<h1>Who is hiring a <mark><a href="${BASE}roles/devops-sre/">DevOps engineer</a></mark> this week?</h1>
<p class="lede">Weekly lead lists of companies with open roles, straight from public job boards. A new hire is a buying signal for sellers, recruiters and agencies. Pick a role, see real leads, no signup.</p>
<p class="cta"><a class="btn" href="${BASE}roles/devops-sre/">Browse ${fmt.format(byRole['devops-sre'].length)} DevOps leads</a> <a class="btn alt" href="${BASE}samples/devops-sre.csv" download>Free sample CSV</a></p>
<p class="hint"><label for="role-pick">Or another role:</label> <select id="role-pick" data-base="${BASE}"><option value="">Choose a role…</option>${ROLES.map((r) => `<option value="${r.id}">${esc(r.name)} (${byRole[r.id].length})</option>`).join('')}</select></p>
<div class="stats" role="group" aria-label="Current numbers">
<a class="stat" href="#roles"><b>${fmt.format(hiringCompanies)}</b><span>companies hiring</span></a>
<div class="stat"><b>${fmt.format(roleJobs)}</b><span>open roles tracked</span></div>
<a class="stat hl" href="#fresh"><b>${fmt.format(stats.new_this_week)}</b><span>new this week</span></a>
<div class="stat"><b>${dateLong(updated).replace(/ \d{4}$/, '')}</b><span>last refresh</span></div></div>
<form id="kw-form" class="search" role="search" data-base="${BASE}"><label for="q" class="hint" style="width:100%">Try a keyword in any job title</label><input id="q" name="q" type="search" autocomplete="off" placeholder="kubernetes, SOC 2, Salesforce, SDR…"><button class="btn" type="submit">Search roles</button></form>
<p class="hint">Examples: <button type="button" class="chip ex">kubernetes</button> <button type="button" class="chip ex">SOC 2</button> <button type="button" class="chip ex">salesforce</button> <button type="button" class="chip ex">SDR</button></p>
<p class="hint">Sources: Greenhouse · Lever · Ashby, ${raw.boards} company job boards, refreshed ${dateLong(updated)} (${rel(updated)}). <a href="${REPO}/issues/new?title=${encodeURIComponent('Add company: ')}">Request a company</a></p>
<div id="kw-out" role="status" aria-live="polite" hidden></div>
</div></section>
<div class="wrap">
<h2 id="roles">Pick a role, get the list</h2>
<ul class="grid">${ROLES.map((r) => `<li><a class="card" href="${BASE}roles/${r.id}/"><div class="n">${fmt.format(byRole[r.id].length)}</div><h3>${esc(r.name)}</h3><div class="m">${fmt.format(newCount(byRole[r.id]))} new</div></a></li>`).join('')}</ul>
<h2 id="fresh">Strongest signals this week</h2>
${table(top, { caption: 'Top company per role category: most open roles, newly posted this week. Several openings in one team usually means a budget was approved', withRole: true, signal: false })}
<h2>How it works</h2>
<ol class="steps"><li><b>Pick a role.</b> Security, DevOps, data, sales and ten more.</li><li><b>Scan the leads.</b> Company, role, place, posted date, direct link to the posting.</li><li><b>Take the list.</b> Free sample CSV now; ${ON ? `the full weekly CSV is ${PRICE} per month` : 'the full weekly CSV is coming as premium'}.</li></ol>
<h2>Free vs premium</h2>
<div class="two eq"><div class="box"><h3>Free</h3><ul><li>Counts for every role and keyword</li><li>Freshest ${FREE_ROWS} leads per role</li><li>Sample CSV (${SAMPLE_ROWS} leads) per role</li></ul></div>
<div class="box pro"><h3><span class="badge pro">Premium</span> ${ON ? 'every Monday' : 'not on sale yet'}</h3><ul><li>All ${fmt.format(hiringCompanies)} companies instead of the freshest ${FREE_ROWS} per role</li><li>Every role title, location and region</li><li>Posting link and careers page URL</li><li>New-since-last-week flag per company</li><li>CSV that imports into Sheets or your CRM</li></ul><p><b>${ON ? '' : 'Planned '}${PRICE} per month, all roles${ON ? ', cancel any time' : ''}.</b></p><p>${payCta(`Subscribe, ${PRICE}/month`)}</p></div></div>
<h2>Questions</h2>
${faq.map(([q, a]) => `<details${faq[0][0] === q ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
</div>`,
});

// ---- premium
const cols = { company: 'Company name', role_category: 'Role category', signal: 'New this week / Team build-out / Single opening / Active', open_roles_in_category: 'How many roles are open in that category', newest_role_title: 'Newest matching role', newest_posted: 'Posting date', newest_job_url: 'Direct link to the posting', all_role_titles: 'Up to 8 matching titles', locations: 'Locations', regions: 'Remote / Europe / North America / Other', company_total_open_roles: 'All open roles at the company', careers_page_url: 'Company job board', ats_source: 'Greenhouse, Lever or Ashby', first_seen: `Date this company first appeared in this role category in our weekly runs (tracking since ${dateLong(seenState.baseline)})`, new_since_last_week: 'yes if the company is new to this role category in the last 7 days: a fresh name, not just a fresh posting' };
const sample3 = leads.slice(0, 3);
page({
  path: 'premium/', cur: 'premium', title: ON ? `Full weekly hiring-signal CSV, ${PRICE}/month | hiring signals` : 'Premium hiring-signal CSVs (waitlist) | hiring signals',
  desc: ON ? `Every company hiring, every role category, in one weekly CSV with posting links and a new-since-last-week flag. ${PRICE} per month, cancel any time.` : 'Full weekly CSV of every company hiring a role: titles, locations, posting links, careers page. Not on sale yet; join the waitlist.',
  jsonld: [{ '@context': 'https://schema.org', '@type': 'Product', name: 'Weekly hiring-signal CSV', description: 'Full weekly CSV of companies hiring a given role, from public job boards.', brand: { '@type': 'Brand', name: 'hiring signals' }, ...(ON ? { offers: { '@type': 'Offer', price: String(pay.priceMonthly), priceCurrency: pay.currency, url: pay.checkoutUrl, availability: 'https://schema.org/InStock' } } : {}) }],
  body: `<div class="wrap"><p class="crumbs"><a href="${BASE}">Hiring signals</a> / Premium</p>
<h1>The full list, <mark>every week</mark></h1>
<p class="lede">The free pages show the freshest ${FREE_ROWS} leads. Premium is the whole list for every role (one CSV, plus one per role), regenerated weekly, ready to import into your CRM or outreach tool.</p>
<div class="callout"><h2 style="margin-top:0"><span class="badge pro">Status</span> ${ON ? 'On sale' : 'Not on sale yet'}</h2>
<p>${ON ? `${PRICE} per month for every role category in one CSV (plus one CSV per category), a new file every Monday, built automatically from the public job boards.` : `Premium is not open for purchase and nothing here takes payment. Join the waitlist and you will be told when it opens. Planned price: ${PRICE} per month for all roles.`}</p>${payCta(`Subscribe on Gumroad, ${PRICE}/month`)}${payNote}</div>
<h2>What is in each row</h2>
<div class="scroll"><table class="sheet"><caption>CSV columns</caption><thead><tr><th>Column</th><th>Meaning</th></tr></thead><tbody>${CSV_COLS.map((c) => `<tr><td data-l="Column"><code>${c}</code></td><td data-l="Meaning">${esc(cols[c])}</td></tr>`).join('')}</tbody></table></div>
<h2>Real rows from this week</h2>
${table(sample3, { caption: 'Three of this week\'s ' + fmt.format(leads.length) + ' company and role rows', withRole: true })}
<h2>Not included, on purpose</h2><ul><li>No emails, phone numbers or names of people.</li><li>No data from sites that disallow automated access.</li><li>Only what companies publish on their own public job boards.</li></ul>
<h2>Try before you buy</h2><p>Every role page has a free sample CSV. <a href="${BASE}#roles">Pick a role</a>.</p></div>`,
});

// ---- about
page({
  path: 'about/', cur: 'about', title: 'How hiring signals works: sources, method, privacy',
  desc: 'Where the data comes from (public Greenhouse, Lever and Ashby job-board APIs), how roles are grouped, what is and is not included, and privacy.',
  body: `<div class="wrap"><p class="crumbs"><a href="${BASE}">Hiring signals</a> / How it works</p>
<h1>How it works</h1>
<h2>Sources</h2><p>Each weekly run reads the public job-board APIs of ${raw.boards} companies on Greenhouse, Lever and Ashby. These are the same feeds companies embed on their own careers pages. We send an identifying User-Agent, a small number of parallel requests, and never log in to anything.</p>
<h2>Method</h2><ol><li>Every open posting is classified into one of ${ROLES.length} role categories by its title.</li><li>Postings are grouped per company and role into one lead.</li><li>Each lead remembers when it was first seen (tracking since ${dateLong(seenState.baseline)}), so the full CSV can mark companies that are <b>new to a role category since last week</b>, even when their posting is older. A lead that disappears for more than 60 days counts as new when it returns.</li><li>Signal: <b>New this week</b> (newest posting is 7 days old or less), <b>Team build-out</b> (3 or more open roles in the category), <b>Single opening</b>, or <b>Active</b>.</li></ol>
<h2>Limits</h2><p>Coverage is ${raw.boards} companies, mostly tech. Title matching is heuristic, so a few rows can be misfiled. A posting date is the date the company published it. A single opening is not proof of a first hire.</p>
<h2 id="privacy">Privacy</h2><p>No accounts, no cookies, no tracking scripts. An anonymous, cookie-free counter adds one to a public tally for page views, sessions and a coarse referrer type (search, social, direct). Nothing identifies you. It is skipped when Do Not Track is on. The waitlist is a public GitHub issue you create yourself.</p>
<h2 id="terms">Data and terms</h2><p>Data is public job-posting information, shown as a preview with links to the original postings. Company names and postings belong to their owners. Open an issue on <a href="${REPO}/issues">GitHub</a> to ask for a company to be removed.</p></div>`,
});

// ---- 404, assets, seo
write('404.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found | hiring signals</title><meta name="robots" content="noindex"><link rel="stylesheet" href="${BASE}style.css"></head><body><main class="wrap"><h1>That page is <mark>missing</mark></h1><p class="lede">Try the role lists instead.</p><a class="btn" href="${BASE}">Back to hiring signals</a></main></body></html>`);
write('favicon.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#fff"/><rect x="4" y="4" width="11" height="11" fill="#0d1021"/><rect x="17" y="4" width="11" height="11" fill="#1740f5"/><rect x="4" y="17" width="11" height="11" fill="#ffe94a" stroke="#0d1021"/><rect x="17" y="17" width="11" height="11" fill="#0d1021"/></svg>');
for (const f of ['style.css', 'app.js', 'count.js']) fs.copyFileSync(`src/${f}`, path.join(dist, f));
const key = fs.readFileSync('src/indexnow.key', 'utf8').trim();
write(`${key}.txt`, key);
const pages = ['', 'premium/', 'about/', ...ROLES.map((r) => `roles/${r.id}/`)];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${url(p)}</loc><lastmod>${updated}</lastmod></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${url('sitemap.xml')}\n`);
fs.writeFileSync('premium/all.csv', toCsv(leads));
console.log(`built ${pages.length} pages, ${leads.length} leads, ${stats.companies_hiring} companies`);
