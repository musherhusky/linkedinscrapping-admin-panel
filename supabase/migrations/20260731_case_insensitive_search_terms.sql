-- Migration: enforce case-insensitive uniqueness on target_search_terms.term
-- Run this in the Supabase SQL Editor, or via `supabase db push` if using the CLI.
--
-- The app already treats terms as duplicates case-insensitively (see
-- normalizeTerm() in TerminosTab.jsx), but the original UNIQUE (user_id, term)
-- constraint from 20260730_create_target_search_terms.sql is case-sensitive
-- at the DB layer. This closes that gap so a write path other than the app's
-- own form (a second tab, a direct API call) can't create both "SEO" and
-- "seo" for the same user.

ALTER TABLE target_search_terms DROP CONSTRAINT IF EXISTS target_search_terms_user_id_term_key;

CREATE UNIQUE INDEX IF NOT EXISTS target_search_terms_user_id_lower_term_key
  ON target_search_terms (user_id, lower(term));
