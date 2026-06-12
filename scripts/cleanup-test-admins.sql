-- =============================================================================
-- Cleanup: remove seeded test-admin ROLE_ADMIN assignments before production.
--
-- Context: Flyway V1__init_schema.sql intentionally seeds 6 customer-email
-- test accounts with BOTH ROLE_USER and ROLE_ADMIN for local/e2e testing.
-- See docs/production-checklist.md (item #1) for rationale.
--
-- Run ONCE against the production userdb BEFORE first production traffic.
-- Idempotent — safe to re-run.
--
-- Usage:
--   psql -h <prod-host> -U postgres -d userdb -f scripts/cleanup-test-admins.sql
-- =============================================================================

BEGIN;

DELETE FROM user_roles
 WHERE role_id = (SELECT id FROM roles WHERE name = 'ROLE_ADMIN')
   AND user_id IN (
       SELECT id FROM users
        WHERE email IN (
            'khanh.tran@email.com',
            'loc.vu@email.com',
            'nghia.bui@email.com',
            'quang.le@email.com',
            'quan.phan@email.com',
            'thao.bui@email.com'
        )
   );

-- Verification (run after COMMIT — expect 1 row: admin@ecommerce.local only).
-- SELECT u.email FROM user_roles ur
--   JOIN roles r ON r.id = ur.role_id
--   JOIN users u ON u.id = ur.user_id
--  WHERE r.name = 'ROLE_ADMIN';

COMMIT;
