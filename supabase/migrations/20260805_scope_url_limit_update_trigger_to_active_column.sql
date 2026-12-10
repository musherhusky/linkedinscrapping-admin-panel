-- Migration: only enforce the URL-limit check on UPDATE when `active` actually changed
-- Run this in the Supabase SQL Editor, or via `supabase db push` if using the CLI.
--
-- Bug: trg_check_url_limit_*_upd (see 20260611_enforce_url_limit.sql /
-- 20260730_extend_url_limit_search_terms.sql) fires check_user_url_limit()
-- on EVERY UPDATE to target_companies/target_people/target_search_terms,
-- not just ones that change the active-URL count. The count only depends on
-- the `active` column, so this over-fires: a user whose active count is
-- already over their plan's max_urls (e.g. after a plan downgrade) gets
-- blocked from editing a row's name/url/term even though that edit doesn't
-- touch `active` and doesn't change the count at all.
--
-- First attempt at this fix used `AFTER UPDATE OF active` (a column-level
-- trigger). That's invalid: Postgres forbids combining a column list with a
-- transition table (REFERENCING NEW TABLE) — confirmed live via
-- "ERROR: 0A000: transition tables cannot be specified for triggers with
-- column lists". Same class of restriction the original migration's own
-- comment already called out for single-event-per-trigger, just a different
-- combination.
--
-- Actual fix: keep the trigger as a plain `AFTER UPDATE` (no column list,
-- so transition tables are allowed), but reference BOTH the OLD and NEW
-- transition tables, and have the function itself skip any user whose rows
-- didn't actually change `active` in this statement. This needs its own
-- function (not the shared check_user_url_limit(), which INSERT triggers
-- also use and which has no OLD TABLE to compare against on insert).
--
--   - Editing name/url/term never sets `active`, so OLD.active =
--     NEW.active for every affected row -> that user is skipped entirely,
--     no longer blocked by a stale over-limit state.
--   - Toggling active (`.update({ active: !current })`) always changes the
--     column, so the "insert inactive, then toggle active" bypass this
--     trigger exists to close is still fully covered.
-- check_user_url_limit() itself (used by the INSERT triggers) is unchanged.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. New function: same limit check, but only for users whose `active`
--    value actually changed on at least one row in this statement.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION check_user_url_limit_on_active_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  r          RECORD;
  v_max_urls INTEGER;
  v_found    BOOLEAN;
  v_current  INTEGER;
BEGIN
  FOR r IN
    SELECT DISTINCT n.user_id
    FROM affected_rows n
    JOIN old_rows o ON o.id = n.id
    WHERE o.active IS DISTINCT FROM n.active
  LOOP

    SELECT p.max_urls
      INTO v_max_urls
      FROM user_plans up
      JOIN plans p ON p.id = up.plan_id
     WHERE up.user_id = r.user_id
       AND up.status IN ('trialing', 'active', 'past_due')
     ORDER BY up.updated_at DESC NULLS LAST
     LIMIT 1;

    v_found := FOUND;

    IF NOT v_found THEN
      SELECT max_urls INTO v_max_urls FROM plans WHERE id = 'free';
    END IF;

    IF v_max_urls IS NULL THEN
      CONTINUE;
    END IF;

    SELECT COUNT(*) INTO v_current
    FROM (
      SELECT 1 FROM target_companies    WHERE user_id = r.user_id AND active
      UNION ALL
      SELECT 1 FROM target_people       WHERE user_id = r.user_id AND active
      UNION ALL
      SELECT 1 FROM target_search_terms WHERE user_id = r.user_id AND active
    ) s;

    IF v_current > v_max_urls THEN
      RAISE EXCEPTION
        'URL_LIMIT_REACHED: plan allows % URLs, this change would leave you with % active',
        v_max_urls, v_current
        USING ERRCODE = 'P0001';
    END IF;

  END LOOP;

  RETURN NULL;
END;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Redeclare the three UPDATE triggers to use it, referencing both
--    transition tables (allowed together; only a column list is forbidden
--    alongside them).
-- ─────────────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_check_url_limit_companies_upd ON target_companies;

CREATE TRIGGER trg_check_url_limit_companies_upd
  AFTER UPDATE ON target_companies
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit_on_active_change();

DROP TRIGGER IF EXISTS trg_check_url_limit_people_upd ON target_people;

CREATE TRIGGER trg_check_url_limit_people_upd
  AFTER UPDATE ON target_people
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit_on_active_change();

DROP TRIGGER IF EXISTS trg_check_url_limit_terms_upd ON target_search_terms;

CREATE TRIGGER trg_check_url_limit_terms_upd
  AFTER UPDATE ON target_search_terms
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit_on_active_change();
