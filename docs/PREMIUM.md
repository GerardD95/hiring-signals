# Premium path (payments are OFF)

The free site publishes the freshest 25 leads and a 10-lead sample CSV per role. Full CSVs are generated every run into `premium/` and uploaded only as the private workflow artifact `premium-csv` (never to Pages, never committed).

## State today
`config/payment.json` has `enabled: false`. The Premium page and role pages show a waitlist (a public GitHub issue form). No payment account exists and no checkout is linked.

## Owner steps to start getting paid
1. Create a payment-link account the owner controls (e.g. Gumroad, Lemon Squeezy or a Stripe Payment Link). KYC and payout details are owner-only.
2. Product: one Gumroad membership "All roles, refreshed weekly", EUR 19/month (`priceMonthly` in `config/payment.json`).
3. Put the Gumroad product URL in `config/payment.json` (`"checkoutUrl"`, must start with https://) and set `"enabled": true`. Push; the site redeploys and the waitlist buttons become buy buttons. `npm test` checks the link is on the Premium page.
4. Fulfilment, weekly and manual at first: open the latest Actions run, download artifact `premium-csv`, upload the CSV to the product (Gumroad lets you replace files and notify buyers). Later this can be automated through the provider API with a repository secret.
5. Email the waitlist (issue authors) once.

## Terms to publish before selling
Data is public job-posting information, with no personal data. Refunds per provider policy. Add the payment provider's terms link to `about/`.
