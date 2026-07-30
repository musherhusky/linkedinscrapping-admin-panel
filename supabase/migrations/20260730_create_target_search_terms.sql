-- Migration: create target_search_terms
-- Run this in the Supabase SQL Editor, or via `supabase db push` if using the CLI.
--
-- Third target type for LinkedIn monitoring, alongside target_companies and
-- target_people: keyword search terms the scraper uses to find matching posts.

CREATE TABLE IF NOT EXISTS target_search_terms (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  term       text NOT NULL CHECK (btrim(term) <> ''),
  active     boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, term)
);

ALTER TABLE target_search_terms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_search_terms" ON target_search_terms
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "insert_own_search_terms" ON target_search_terms
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "update_own_search_terms" ON target_search_terms
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "delete_own_search_terms" ON target_search_terms
  FOR DELETE USING (auth.uid() = user_id);
