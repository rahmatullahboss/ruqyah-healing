# D1 production cutover — 2026-11-28

- Released exact GitHub commit 033150f from an isolated clean worktree, without the unrelated homepage video edit.
- Worker version: 9508734b-3cf4-48ad-9b26-850e22a73cc5. Previous version: da56b8af-7fd3-48ea-8176-f3c79f032c86.
- Production binding: DB → ruqyah-healing-db. Existing variables and secrets retained.
- Source comparison immediately before and after release: 22 tables, 144 rows, unchanged. No explicit write freeze was applied; post-cutover source parity was verified.
- Remote D1 full row parity after deployment: 22 tables, 144 rows, exact converted column values matched backup.
- Production smoke tests: 16/16 PASS. Public settings API and content sitemap: HTTP 200.
- Unit tests: 475/475 PASS; isolated Worker smoke and maintenance scripts passed before cutover.
- No fabricated production booking, enrollment or payment created. Authenticated live login and live business writes not exercised.
- Retain Neon, its manual snapshot and the independent private backup. Do not revert to stale Neon after D1 receives writes without reconciliation.
