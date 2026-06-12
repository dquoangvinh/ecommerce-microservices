-- ============================================================================
-- V2 — Assign ROLE_ADMIN to admin@ecommerce.local
--
-- The V1 consolidated seed assigned ROLE_ADMIN to 6 customer test accounts
-- (see V1 comment: "Assign ROLE_ADMIN to 6 users") but missed the dedicated
-- admin user (admin@ecommerce.local). Result: the admin user shows only
-- ROLE_USER in the /admin/customers list, indistinguishable from regular
-- customers.
--
-- This migration adds the missing assignment. It is fully idempotent — safe
-- to re-run, and a no-op if either the user or the role is absent (so a
-- fresh deploy without the admin seed user simply skips).
-- ============================================================================

INSERT INTO user_roles (id, user_id, role_id, assigned_at)
SELECT gen_random_uuid(), u.id, r.id, now()
FROM users u
CROSS JOIN roles r
WHERE u.email = 'admin@ecommerce.local'
  AND r.name = 'ROLE_ADMIN'
  AND NOT EXISTS (
      SELECT 1 FROM user_roles ur
      WHERE ur.user_id = u.id AND ur.role_id = r.id
  );
