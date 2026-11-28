# Worker architecture optimization — 2026-11-28

## Changes
- Custom Cloudflare Worker entrypoint uses the Astro 6 supported `handle` adapter. Anonymous cache HIT is returned before entering Astro; other requests retain normal middleware and authentication. Cache namespace v2, same 60-second TTL, existing exclusion policy preserved.
- Conditions, audience index, glossary index, location index and Bangla diagnosis landing now emit static HTML assets; static assets are served asset-first, API requests remain Worker-first.
- Drizzle uses explicit table query builders without rebuilding unused relational schema metadata. Runtime source has no relational `db.query` consumers.
- Public settings anonymous GET fast path validates environment and uses a native parameterized D1 projection of only five public keys; signed-in/unknown cookie requests use Astro fallback with the same DTO. Payment settings are never cached, and all writes use the existing authenticated handler.
- Production database schema and records are untouched. Existing local homepage video edit excluded.

## Verification
- Unit tests: 478/478 PASS. Production build and Wrangler dry-run: PASS. Native Worker integration: 16/16 PASS plus explicit five static asset, public settings fresh readback, cookie and analytics cookie cache assertions. Three local maintenance scripts pass.
- Prior local seven-request medians: HIT 11.13 ms, bypass 14.25 ms. Latest local seven-request medians: HIT 4.8 ms, bypass 7.1 ms. Separate local runs, wall time not CPU time; not a controlled production A/B.
- Latest dry-run: 177 modules, 4766.06 KiB upload, 874.63 KiB gzip. Last live release dry-run: 185 modules, 5093.38 KiB, 931.97 KiB gzip.

## Production acceptance
Deploy the exact committed revision after explicit owner instruction; check live public routes, settings freshness, protected-route rejection, repeat same-origin anonymous requests for X-Ruqyah-Cache MISS/HIT, and compare Cloudflare Observability invocation CPU p50/p95 grouped by route and deployment version with sufficient comparable traffic. Separate static assets (no Worker invocation), cache HIT, dynamic SSR, and auth/API. No guaranteed 2–3 ms CPU target until actual production measurements. No production deploy performed in this optimization step.
