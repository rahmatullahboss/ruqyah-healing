# Ruqyah D1 migration — release checklist
Status: database imported and verified; application cutover not yet deployed.

## Evidence
- Neon production manual snapshot: ruqyah-before-d1-2026-11-28.
- Private local archive and JSON export: private-backups/ruqyah-2026-11-28T08-30-24-571Z/ (ignored by Git; keep both).
- Source backup contained 22 tables and 144 rows. All rows and columns matched remote D1 after conversion. Historical duplicate bookings/payment identifiers were preserved.
- Target: Cloudflare D1 ruqyah-healing-db, APAC. Binding DB.
- Baseline and guard SQL applied and registered in the migration ledger. No pending migration at verification.
- All runtime queries now use Drizzle SQLite/D1. PostgreSQL schema retained only for migration parity tests; Neon backup/verification utilities remain for recovery.
- 475 unit tests passed; native D1 atomic checks and isolated Worker runtime integration (16/16) passed. Public routes, database-driven article and sitemap checks passed. All three maintenance scripts passed against disposable local D1.
- Database-backed public pages render dynamically; dynamic content sitemap is linked in robots.txt.
- Maintenance seed and backfill scripts are local-only. Legacy bulk-admin helper is retired.

## Cutover gate
1. Preserve pre-existing uncommitted homepage video edit and bridge changes; do not unintentionally release unrelated edits.
2. Review and commit the migration source only; no private backups, credentials, or generated private SQL/JSON in Git.
3. Before live cutover, stop or quiesce writes to the old Worker and compare Neon against the verified backup again. If changed, take a fresh consistent backup and reconcile all changes on D1 before release. Do not blindly reimport baseline over existing D1.
4. Verify the target D1 migration ledger, full-row parity, current Worker rollback version, and retained production secrets. Do not delete the old Neon database or remove its connection secret.
5. Deploy the reviewed revision after explicit deploy authorization. Verify public pages, database-dependent API reads, ordinary login and admin readback. Do not create fabricated bookings or payments on production.
6. If rollback is needed after D1 receives live writes, reconcile those writes first; switching to stale Neon would lose them. Preserve backups and D1 state.
