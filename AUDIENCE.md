# Audience: hiring-signals

## Who it is for
1. **B2B sellers (SDRs, founders, AEs)** selling dev tools, security, data, HR tech or services. A company opening its first DevOps, security or data role is a buying signal. They want a list of those companies this week, not a database login.
2. **Recruiters and staffing agencies** who need companies that are hiring right now for a role they place, with a link to the real posting.
3. **Freelancers and agencies** (design, marketing, engineering) who pitch companies that visibly need that capacity.

## Job to be done
"Give me a fresh list of companies actively hiring a {role}, so I can reach out before anyone else does."

## Outcome-first UX
- Above the fold, within 10 seconds: what it is, how many companies are hiring right now, when it was refreshed, and role buttons that open a ready list.
- A role page shows real leads immediately (company, role, location, posted date, link), no signup.
- Free: role and keyword views, counts, a public 10-lead sample CSV per role.
- Premium (not yet on sale): the full weekly CSV per role. The page says so plainly and offers a waitlist.
- Honest limits: only public ATS job boards (Greenhouse, Lever, Ashby), no contact data, no personal data.

## Design direction
**Identity: "the spreadsheet you were about to build".** The product is a CSV, so the interface looks like a clean, confident sheet.
- White paper, visible grid lines, monospaced data cells, sticky column header, row numbers.
- One cobalt blue (`#1740f5`) for actions and a highlighter yellow (`#ffe94a`) used only for "new this week" and the premium marker.
- Heavy grotesque sans headlines (system UI stack, no web fonts: faster, private, $0), tight tracking, big numerals.
- Distinct from the portfolio's cream/serif and dark-ticker sites: light, grid-based, blue and yellow, no serifs, no dark mode as the default look.
- Mobile first: tables become stacked cards under 640px; tap targets at least 44px; role chips scroll horizontally.
- Accessible: WCAG AA contrast, visible focus ring, semantic tables with captions, skip link, `prefers-reduced-motion` respected, no information by color alone ("New" is a text badge).

## Voice
Plain, specific, numbers first. No hype, no "AI-powered".

## Trust rules
- Data comes only from the public job-board APIs the companies publish themselves; each lead links back to the original posting.
- No emails, no names of individuals, no scraping of sites that forbid it.
- Anonymous cookie-free counter only (disclosed on the privacy page).

## Distribution (free channels)
GitHub topic SEO, per-role static pages indexed by search, r/sales, r/recruiting, Indie Hackers, LinkedIn posts by the owner. See `distribution/PLAN.md`.
