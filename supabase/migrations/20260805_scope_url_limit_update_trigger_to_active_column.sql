-- Migration: scope the URL-limit UPDATE triggers to the `active` column only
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
-- Fix: redeclare each UPDATE trigger as `AFTER UPDATE OF active`, a
-- column-level trigger that only fires when `active` is included in the
-- statement's SET clause. This is a strict narrowing:
--   - Editing name/url/term (never sets `active`) no longer fires the
--     trigger at all -> no longer blocked by a stale over-limit state.
--   - Toggling active (`.update({ active: !current })`) always sets
--     `active` explicitly, so the "insert inactive, then toggle active"
--     bypass this trigger exists to close is still fully covered.
-- check_user_url_limit() itself is unchanged.

-- ─────────────────────────────────────────────────────────────────────────────
-- target_companies
-- ─────────────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_check_url_limit_companies_upd ON target_companies;

CREATE TRIGGER trg_check_url_limit_companies_upd
  AFTER UPDATE OF active ON target_companies
  REFERENCING NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit();

-- ─────────────────────────────────────────────────────────────────────────────
-- target_people
-- ─────────────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_check_url_limit_people_upd ON target_people;

CREATE TRIGGER trg_check_url_limit_people_upd
  AFTER UPDATE OF active ON target_people
  REFERENCING NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit();

-- ─────────────────────────────────────────────────────────────────────────────
-- target_search_terms
-- ─────────────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_check_url_limit_terms_upd ON target_search_terms;

CREATE TRIGGER trg_check_url_limit_terms_upd
  AFTER UPDATE OF active ON target_search_terms
  REFERENCING NEW TABLE AS affected_rows
  FOR EACH STATEMENT EXECUTE FUNCTION check_user_url_limit();
