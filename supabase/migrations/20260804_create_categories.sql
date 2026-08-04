-- Migration: create categories and category_items
-- Run this in the Supabase SQL Editor, or via `supabase db push` if using the CLI.
--
-- Lets each user define custom categories (e.g. Clientes, Competidores) and
-- assign any number of them to their companies, people, or search terms.
-- category_items is a polymorphic many-to-many join, same pattern as
-- list_items (source_type + reference), except keyed by item_id (uuid)
-- since target_companies/target_people/target_search_terms all have their
-- own id (list_items instead matches by url).

CREATE TABLE IF NOT EXISTS categories (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (btrim(name) <> ''),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Table-level UNIQUE only accepts plain columns, not expressions like
-- lower(name) — same gotcha already hit (and fixed) for target_search_terms
-- in 20260731_case_insensitive_search_terms.sql. Use a unique index instead.
CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_user_id_lower_name
  ON categories (user_id, lower(name));

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_categories" ON categories
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "insert_own_categories" ON categories
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "update_own_categories" ON categories
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete_own_categories" ON categories
  FOR DELETE USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS category_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_type   text NOT NULL CHECK (item_type IN ('company', 'person', 'term')),
  item_id     uuid NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, item_type, item_id)
);

CREATE INDEX IF NOT EXISTS idx_category_items_category ON category_items (category_id);
CREATE INDEX IF NOT EXISTS idx_category_items_item ON category_items (item_type, item_id);

ALTER TABLE category_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_category_items" ON category_items
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "insert_own_category_items" ON category_items
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "update_own_category_items" ON category_items
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete_own_category_items" ON category_items
  FOR DELETE USING (auth.uid() = user_id);
