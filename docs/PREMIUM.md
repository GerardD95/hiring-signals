# Premium: weekly CSV membership

The free site publishes the freshest 25 leads and a 10-lead sample CSV per role. The full list (every company, every role category, 15 columns including `first_seen` and `new_since_last_week`) is sold as a monthly Gumroad membership, EUR 9 per month.

## How delivery works (no manual step)
- This repo's `pages.yml` refreshes the site every Monday at 05:00 UTC and commits `data/seen.json` (first-seen dates per company and role, hashed keys).
- A workflow in the owner's private registry repo checks out this repo every Monday at 07:17 UTC, fetches the job boards, builds the full CSVs, checks them (row count, columns, https links, no email or phone-like text, freshness, no duplicates) and replaces the files in the Gumroad membership through the Gumroad API. If a check fails, nothing is uploaded and members keep last week's file.
- Full CSVs are never published on Pages or committed here. `premium/` also goes into a private run artifact for debugging.

## Switches
`config/payment.json`: `enabled: true` and `checkoutUrl` (the Gumroad product URL) turn on the buy buttons; `priceMonthly` and `currency` drive the price shown. With `enabled: false` the site shows the waitlist instead.
