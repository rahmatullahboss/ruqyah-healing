# Worker CPU optimization — 2026-11-28

Dashboard baseline: median CPU 14.65 ms (owner screenshot; not a controlled measurement).

- Allowlisted public anonymous GET HTML/XML edge cache, TTL 60 seconds, host and locale separated. No arbitrary query strings, authorization, unknown cookies, conditional requests, redirects, errors, private/no-store responses, varying responses or Set-Cookie responses cached. Known analytics-only cookies eligible. Browser receives private/no-store on cached HTML, not shared cached personalized responses.
- Cache excludes admin, profile, booking, enrollment, authentication, article detail, payment settings, and all write routes. Payment settings are always live. Public listing changes can take up to 60 seconds to appear at an edge location.
- Homepage reads six post summaries instead of full article bodies; category/blog/related cards select only their needed fields. Course content grouping is linear. Anonymous GET middleware avoids unnecessary route parsing and admin email set construction.
- Unit tests 478/478 PASS; local production build PASS; isolated Worker integration 16/16 PASS. Native runtime demonstrated cache hit, analytics-only cookie hit, unknown cookie bypass and payment settings bypass.
- Seven alternating local homepage requests per group: median response wall time 11.13 ms HIT, 14.25 ms bypass. These are not Cloudflare CPU metrics; live p50/p95 must be measured after deployment with sufficient traffic.
- Preserve unrelated local homepage video edit. No database schema or production data changes.
