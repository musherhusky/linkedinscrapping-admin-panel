-- Migration: extend check_user_url_limit to count target_search_terms
-- Run this in the Supabase SQL Editor, or via `supabase db push` if using the CLI.
--
-- target_search_terms is a third "target" type (see 20260730_create_target_search_terms.sql).
-- It must count against the same per-plan max_urls limit as target_companies/target_people,
-- via the same AFTER STATEMENT trigger pattern documented in 20260611_enforce_url_limit.sql.

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Supporting index (cheap COUNT on active rows per user)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_target_search_terms_user_active
  ON target_search_terms (user_id) WHERE active;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Redefine the shared statement-level function to include target_search_terms
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION check_user_url_limit()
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
  FOR r IN SELECT DISTINCT user_id FROM affected_rows LOOP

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
-- 2. Triggers on target_search_terms — same AFTER STATEMENT pattern as the
--    other two tables (single-event, no column list — transition tables
--    forbid both when combined).
-- ─────────────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_check_url_limit_terms_ins ON target_search_terms;
DROP TRIGGER IF EXISTS trg_check_url_limit_terms_upd ON target_search_terms;

CREATE TRIGGER trg_check_url_limit_terms_ins
  AFTER INSERT ON target_search_terms
  REFERENCING NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit();

CREATE TRIGGER trg_check_url_limit_terms_upd
  AFTER UPDATE ON target_search_terms
  REFERENCING NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit();
