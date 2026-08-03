-- Migration: drop stale BEFORE ROW url-limit triggers on target_companies/target_people
-- Run this in the Supabase SQL Editor, or via `supabase db push` if using the CLI.
--
-- Incident: 20260611_enforce_url_limit.sql was supposed to replace an older
-- per-row implementation of the URL-limit check with the current AFTER
-- STATEMENT / transition-table one, via:
--   DROP TRIGGER IF EXISTS trg_check_url_limit_companies ON target_companies;
--   DROP TRIGGER IF EXISTS trg_check_url_limit_people     ON target_people;
-- Against the live database, those two DROP statements never took effect —
-- the old BEFORE ROW INSERT triggers (tgtype 7, no REFERENCING clause)
-- stayed active alongside the new statement-level ones. Once
-- check_user_url_limit() was later redefined to read the `affected_rows`
-- transition table (unconditionally, for every caller), the old row-level
-- triggers started failing on every INSERT into target_companies /
-- target_people with: "relation \"affected_rows\" does not exist" — because
-- a BEFORE ROW trigger has no transition table bound.
--
-- Confirmed live via:
--   SELECT tgname, tgtype, tgenabled FROM pg_trigger
--   WHERE tgrelid = 'target_companies'::regclass AND NOT tgisinternal;
-- which showed both trg_check_url_limit_companies (tgtype 7) and
-- trg_check_url_limit_companies_ins/_upd (tgtype 4/16) present at once;
-- same pattern confirmed on target_people.
--
-- This migration re-issues the same DROP TRIGGER IF EXISTS statements,
-- idempotently, so a fresh run always converges to the correct state
-- (only the *_ins / *_upd statement-level triggers survive).

DROP TRIGGER IF EXISTS trg_check_url_limit_companies ON target_companies;
DROP TRIGGER IF EXISTS trg_check_url_limit_people     ON target_people;
