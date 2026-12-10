-- Migration: enforce URL limit per plan (server-side, bulk- and update-safe)
-- Run this in the Supabase SQL Editor, or via `supabase db push` if using the CLI.
--
-- Schema verified against the live project: user_plans(plan_id, status, updated_at),
-- plans(id, max_urls), target_companies/target_people(user_id, active) all exist.
--
-- What it does:
--   After any INSERT or UPDATE on target_companies / target_people, recomputes
--   the user's total ACTIVE URLs across both tables and rejects the whole
--   statement if it exceeds the max_urls of their effective plan.
--
-- Why AFTER ... FOR EACH STATEMENT (and not BEFORE ROW):
--   A BEFORE ROW trigger running COUNT(*) cannot see sibling rows inserted in
--   the same multi-row INSERT (MVCC command-id visibility), so a single bulk
--   insert could blow past the limit. An AFTER STATEMENT trigger with a
--   transition table sees the final state, counts once, and aborts atomically.
--   Covering UPDATE closes the "insert inactive, then toggle active" bypass.
--
-- Effective plan resolution:
--   1. The user's active plan row (status trialing/active/past_due).
--   2. If the user has NO such row, fall back to the 'free' plan limit.
--   3. max_urls IS NULL on the resolved plan -> unlimited (allowed).

-- ⚠️  SUPERSEDED (partially): if you ever re-run this file standalone, the
-- check_user_url_limit() function below reverts to counting only
-- target_companies + target_people. Also re-run 20260730_extend_url_limit_search_terms.sql
-- afterwards to restore the target_search_terms branch of the count.

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Supporting indexes (cheap COUNT on active rows per user)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_target_companies_user_active
  ON target_companies (user_id) WHERE active;

CREATE INDEX IF NOT EXISTS idx_target_people_user_active
  ON target_people (user_id) WHERE active;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Shared statement-level function used by both tables
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION check_user_url_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp          -- hardening: avoid search_path hijacking
AS $$
DECLARE
  r          RECORD;
  v_max_urls INTEGER;
  v_found    BOOLEAN;
  v_current  INTEGER;
BEGIN
  -- Iterate over every distinct user touched by this statement.
  -- `affected_rows` is the transition table declared on the triggers below.
  FOR r IN SELECT DISTINCT user_id FROM affected_rows LOOP

    -- 1) Resolve the user's active plan limit (NULL column = unlimited).
    SELECT p.max_urls
      INTO v_max_urls
      FROM user_plans up
      JOIN plans p ON p.id = up.plan_id
     WHERE up.user_id = r.user_id
       AND up.status IN ('trialing', 'active', 'past_due')
     ORDER BY up.updated_at DESC NULLS LAST   -- deterministic if duplicates exist
     LIMIT 1;

    v_found := FOUND;

    -- 2) No active plan row -> fall back to the Free plan limit.
    IF NOT v_found THEN
      SELECT max_urls INTO v_max_urls FROM plans WHERE id = 'free';
    END IF;

    -- 3) Unlimited (resolved plan has no cap, or 'free' plan is undefined).
    IF v_max_urls IS NULL THEN
      CONTINUE;
    END IF;

    -- Count current ACTIVE URLs across both tables (final post-statement state).
    SELECT COUNT(*) INTO v_current
    FROM (
      SELECT 1 FROM target_companies WHERE user_id = r.user_id AND active
      UNION ALL
      SELECT 1 FROM target_people    WHERE user_id = r.user_id AND active
    ) s;

    IF v_current > v_max_urls THEN
      RAISE EXCEPTION
        'URL_LIMIT_REACHED: plan allows % URLs, this change would leave you with % active',
        v_max_urls, v_current
        USING ERRCODE = 'P0001';
    END IF;

  END LOOP;

  RETURN NULL;                                -- ignored for AFTER STATEMENT triggers
END;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Triggers on target_companies — ONE PER EVENT
--    Postgres forbids transition tables (REFERENCING NEW TABLE) on triggers with
--    a column list OR with more than one event. So we use a separate INSERT and
--    UPDATE trigger, each single-event and without a column list.
-- ─────────────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_check_url_limit_companies     ON target_companies;  -- old per-row trigger, if present
DROP TRIGGER IF EXISTS trg_check_url_limit_companies_ins ON target_companies;
DROP TRIGGER IF EXISTS trg_check_url_limit_companies_upd ON target_companies;

CREATE TRIGGER trg_check_url_limit_companies_ins
  AFTER INSERT ON target_companies
  REFERENCING NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit();

CREATE TRIGGER trg_check_url_limit_companies_upd
  AFTER UPDATE ON target_companies
  REFERENCING NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit();

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Triggers on target_people — ONE PER EVENT
-- ─────────────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_check_url_limit_people     ON target_people;        -- old per-row trigger, if present
DROP TRIGGER IF EXISTS trg_check_url_limit_people_ins ON target_people;
DROP TRIGGER IF EXISTS trg_check_url_limit_people_upd ON target_people;

CREATE TRIGGER trg_check_url_limit_people_ins
  AFTER INSERT ON target_people
  REFERENCING NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit();

CREATE TRIGGER trg_check_url_limit_people_upd
  AFTER UPDATE ON target_people
  REFERENCING NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit();
