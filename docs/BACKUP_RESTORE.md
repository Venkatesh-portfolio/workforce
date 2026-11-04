# Backup & Restore — PostgreSQL

**Rule: take a backup before any migration. Migrations are additive (no DROP/TRUNCATE of data), but always back up first.**

## Backup
```bash
# Full logical backup (custom format, compressed)
pg_dump -Fc -h $DB_HOST -U $DB_USER -d $DB_NAME -f workforce_$(date +%Y%m%d_%H%M).dump
# Schema only (for review)
pg_dump -s -h $DB_HOST -U $DB_USER -d $DB_NAME -f workforce_schema.sql
```
Managed hosts: enable automated daily backups + point-in-time recovery (Render/Railway/RDS all support this). Keep ≥7 days; copy a weekly dump to separate storage (encrypted).

## Restore (into a NEW database first — never overwrite production blindly)
```bash
createdb -h $DB_HOST -U $DB_USER workforce_restore_test
pg_restore -h $DB_HOST -U $DB_USER -d workforce_restore_test --no-owner workforce_YYYYMMDD_HHMM.dump
# verify row counts, then switch the app's DB_NAME only after approval
```

## Applying migration 004 to the existing database
1. `pg_dump -Fc ... -f backup_before_004.dump`
2. Review `server/src/database/migrations/004_platform_completion.sql` (creates new tables/indexes; widens `users_role_check` to add SUPER_ADMIN and RECRUITMENT_PARTNER).
3. Check for conflicts the new unique indexes would hit:
   ```sql
   SELECT job_id, worker_id, COUNT(*) FROM job_offers WHERE status='PENDING' GROUP BY 1,2 HAVING COUNT(*)>1;
   SELECT job_id, worker_id, COUNT(*) FROM bookings WHERE status IN ('CONFIRMED','ACTIVE') GROUP BY 1,2 HAVING COUNT(*)>1;
   ```
   Resolve any duplicates manually (with approval) before applying.
4. `psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f 004_platform_completion.sql`

## Creating the founder (SUPER_ADMIN) account in production
Never use seed accounts in production. Register normally, then (with DB access):
```sql
UPDATE users SET role = 'SUPER_ADMIN' WHERE email = 'founder@yourdomain.com';
```
