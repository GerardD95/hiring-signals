// Fetchers for the public job-board APIs of Greenhouse, Lever and Ashby. Normalized output, no dependencies.
export const UA = 'hiring-signals/1.0 (+https://github.com/GerardD95/hiring-signals)';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (res.status === 404) return null;
      if (res.status === 429 || res.status >= 500) { await sleep(1500 * (i + 1)); continue; }
      if (!res.ok) return null;
      return await res.json();
    } catch { await sleep(1000 * (i + 1)); }
  }
  return null;
}

const iso = (v) => { if (v == null || v === '') return ''; const d = new Date(v); return isNaN(d) ? '' : d.toISOString().slice(0, 10); };
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

export const careersUrl = (ats, slug) => ({
  greenhouse: `https://boards.greenhouse.io/${slug}`,
  lever: `https://jobs.lever.co/${slug}`,
  ashby: `https://jobs.ashbyhq.com/${slug}`,
}[ats]);

export const fetchers = {
  async greenhouse(slug) {
    const d = await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`);
    if (!d || !Array.isArray(d.jobs)) return null;
    return d.jobs.map((j) => ({
      company: clean(j.company_name), id: String(j.id), title: clean(j.title), location: clean(j.location?.name),
      department: '', url: j.absolute_url, posted: iso(j.first_published || j.updated_at),
    }));
  },
  async lever(slug) {
    const d = await getJson(`https://api.lever.co/v0/postings/${slug}?mode=json`);
    if (!Array.isArray(d)) return null;
    return d.map((j) => ({
      company: '', id: String(j.id), title: clean(j.text), location: clean(j.categories?.location || j.country),
      department: clean(j.categories?.team || j.categories?.department), url: j.hostedUrl, posted: iso(j.createdAt),
      remote: j.workplaceType === 'remote',
    }));
  },
  async ashby(slug) {
    const d = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${slug}`);
    if (!d || !Array.isArray(d.jobs)) return null;
    return d.jobs.filter((j) => j.isListed !== false).map((j) => ({
      company: '', id: String(j.id), title: clean(j.title), location: clean(j.location),
      department: clean(j.department || j.team), url: j.jobUrl, posted: iso(j.publishedAt), remote: j.isRemote === true,
    }));
  },
};

export async function pool(items, size, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}
