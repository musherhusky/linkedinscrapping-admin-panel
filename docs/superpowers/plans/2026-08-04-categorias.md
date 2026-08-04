# Categorías personalizadas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let each user define custom categories (e.g. Clientes, Competidores) and assign any number of them to their Empresas, Personas, and Términos, with management in Settings and quick-create from each add form — implemented natively on both `develop` and `v2`, then `develop` merged to `main`.

**Architecture:** Two new tables (`categories`, `category_items` — a polymorphic many-to-many join keyed by `item_type` + `item_id`, same pattern as the existing `list_items`). A new shared `CategoryMultiSelect.jsx` component (checkbox popover + inline quick-create) gets dropped into the add form of `EmpresasTab.jsx`, `PersonasTab.jsx`, and `TerminosTab.jsx` on each branch, plus a new `CategoriasTab.jsx` management screen mirroring the existing `ListasTab.jsx` CRUD pattern. `develop` gets a plain-Tailwind/hardcoded-Spanish version of everything (matching its own conventions); `v2` gets an i18next + design-token version (matching its own conventions) — no code is ported between branches, only the DB migration is shared via cherry-pick.

**Tech Stack:** React 18 + Vite, Supabase (Postgres + RLS + Auth). `v2` additionally uses `react-i18next` and CSS custom-property design tokens.

## Global Constraints

- Categories are optional (0 or more per item) — never required to save an Empresa/Persona/Término.
- Category names are case-insensitively unique per user (`UNIQUE (user_id, lower(name))`), same lesson as `target_search_terms`.
- No color/icon per category — plain-text tag badges, matching the existing neutral badge style.
- No plan-limit interaction — categories and `category_items` do not count against `max_urls`.
- The category selector only appears in each tab's **single-item** add form. Bulk import (Empresas/Personas) does not get a category selector — out of scope per spec.
- No cascade cleanup of orphaned `category_items` when an Empresa/Persona/Término is deleted — accepted gap, not required for this version.
- No automated test framework exists in this repo — verification is build checks plus a documented manual QA pass.
- Every DB migration file must include a header comment stating it's meant to be run via the Supabase SQL Editor (or `supabase db push`), matching the existing migration files' style.
- Each task ends in its own commit.

---

## Task 1: Migration — `categories` + `category_items` (develop)

**Files:**
- Create: `supabase/migrations/20260804_create_categories.sql`

**Interfaces:**
- Produces: table `categories(id, user_id, name, created_at)`, unique on `(user_id, lower(name))`; table `category_items(id, category_id, user_id, item_type, item_id, created_at)`, unique on `(category_id, item_type, item_id)`, `item_type IN ('company','person','term')`. Both RLS-scoped to `user_id = auth.uid()`. Consumed by every later task's Supabase queries.

- [ ] **Step 1: Write the migration**

```sql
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
```

- [ ] **Step 2: Run the migration against the Supabase project**

Open the Supabase project's SQL Editor and paste/run the SQL from Step 1. (If running in an environment with no DB credentials, skip this step and Step 3 — write and commit the file only, and say so plainly in the report; this is expected, not a blocker.)

- [ ] **Step 3: Verify**

```sql
SELECT table_name FROM information_schema.tables WHERE table_name IN ('categories', 'category_items');
SELECT policyname FROM pg_policies WHERE tablename IN ('categories', 'category_items') ORDER BY tablename, policyname;
```

Expected: 2 rows for the first query; 8 rows for the second (4 policies × 2 tables).

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260804_create_categories.sql
git commit -m "feat(db): create categories and category_items tables"
```

---

## Task 2: `CategoryMultiSelect.jsx` (develop)

**Files:**
- Create: `src/components/CategoryMultiSelect.jsx`

**Interfaces:**
- Consumes: `input` from `./ui.jsx`; `supabase` from `../supabaseClient`.
- Produces: `export default function CategoryMultiSelect({ userId, selectedIds, onChange })` — `selectedIds` is an array of category `id`s currently selected; `onChange(newArray)` is called on every toggle/create. Consumed by Tasks 3-5 (embedded inside each tab's add form).

- [ ] **Step 1: Write the component**

```jsx
import { useState, useEffect } from 'react';
import { input } from './ui.jsx';
import { supabase } from '../supabaseClient';

export default function CategoryMultiSelect({ userId, selectedIds, onChange }) {
  const [categories, setCategories] = useState([]);
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadCategories();
  }, [userId]);

  const loadCategories = async () => {
    const { data } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', userId)
      .order('name');
    setCategories(data || []);
  };

  const toggle = (id) => {
    if (selectedIds.includes(id)) onChange(selectedIds.filter((x) => x !== id));
    else onChange([...selectedIds, id]);
  };

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setError('');
    setCreating(true);
    try {
      const { data, error } = await supabase
        .from('categories')
        .insert({ user_id: userId, name: trimmed })
        .select()
        .single();
      if (error) throw error;
      setCategories((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
      onChange([...selectedIds, data.id]);
      setNewName('');
    } catch (err) {
      setError(err.message.includes('duplicate') ? 'Ya tienes una categoría con ese nombre' : err.message);
    } finally {
      setCreating(false);
    }
  };

  const label = selectedIds.length === 0
    ? 'Sin categoría'
    : `${selectedIds.length} categoría${selectedIds.length !== 1 ? 's' : ''} seleccionada${selectedIds.length !== 1 ? 's' : ''}`;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`${input} text-left flex items-center justify-between`}
      >
        <span>{label}</span>
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/>
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg p-2 max-h-64 overflow-y-auto">
            {categories.length === 0 ? (
              <p className="text-xs text-gray-400 px-2 py-1.5">No tienes categorías todavía</p>
            ) : (
              <div className="space-y-0.5 mb-2">
                {categories.map((cat) => {
                  const active = selectedIds.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggle(cat.id)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-gray-50 transition text-left"
                    >
                      <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        active ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-300'
                      }`}>
                        {active && (
                          <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 12 12"><path d="M10 3L5 8.5 2 5.5l-.7.7L5 10l5.7-7.3z"/></svg>
                        )}
                      </span>
                      <span className="text-sm text-gray-700 truncate">{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="border-t border-gray-100 pt-2">
              {error && <p className="text-xs text-red-600 mb-1">{error}</p>}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreate(); } }}
                  placeholder="Nueva categoría..."
                  className="flex-1 px-2 py-1 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={creating || !newName.trim()}
                  className="px-2 py-1 bg-blue-600 text-white text-xs rounded-md hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
```

**Important:** the quick-create input/button use `type="button"` and a plain `onClick`/`onKeyDown` handler — **not** a nested `<form>`. This component gets embedded inside each tab's own `<form onSubmit={handleAddX}>` (Tasks 3-5); nesting a second `<form>` inside it would be invalid HTML with undefined submit behavior.

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors. (`CategoryMultiSelect` isn't imported anywhere yet — that's expected, handled by Task 3.)

- [ ] **Step 3: Commit**

```bash
git add src/components/CategoryMultiSelect.jsx
git commit -m "feat(categorias): add CategoryMultiSelect component"
```

---

## Task 3: Wire categories into `EmpresasTab.jsx` (develop)

**Files:**
- Modify: `src/components/EmpresasTab.jsx`

**Interfaces:**
- Consumes: `CategoryMultiSelect` from Task 2 (`{ userId, selectedIds, onChange }`).

- [ ] **Step 1: Add the import**

Find:

```jsx
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
```

Replace with:

```jsx
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import CategoryMultiSelect from './CategoryMultiSelect';
```

- [ ] **Step 2: Add state for selected categories and the per-item category-name map**

Find:

```jsx
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    loadCompanies();
  }, [userId]);
```

Replace with:

```jsx
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});

  useEffect(() => {
    loadCompanies();
  }, [userId]);
```

- [ ] **Step 3: Load category names for the loaded companies**

Find:

```jsx
  const loadCompanies = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('target_companies')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCompanies(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
```

Replace with:

```jsx
  const loadCompanies = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('target_companies')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCompanies(data || []);
      await loadCategoryNames((data || []).map((c) => c.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadCategoryNames = async (companyIds) => {
    if (companyIds.length === 0) { setCategoryNamesByItem({}); return; }
    const { data } = await supabase
      .from('category_items')
      .select('item_id, categories(name)')
      .eq('user_id', userId)
      .eq('item_type', 'company')
      .in('item_id', companyIds);
    const map = {};
    (data || []).forEach((row) => {
      if (!row.categories) return;
      if (!map[row.item_id]) map[row.item_id] = [];
      map[row.item_id].push(row.categories.name);
    });
    setCategoryNamesByItem(map);
  };
```

- [ ] **Step 4: Save category associations when a company is added**

Find:

```jsx
    try {
      const { error } = await supabase
        .from('target_companies')
        .insert({ user_id: userId, url: newCompany.url, name: newCompany.name, active: true });

      if (error) throw error;
      setNewCompany({ url: '', name: '' });
      setShowForm(false);
      loadCompanies();
    } catch (err) {
      setError(err.message);
    }
  };
```

Replace with:

```jsx
    try {
      const { data, error } = await supabase
        .from('target_companies')
        .insert({ user_id: userId, url: newCompany.url, name: newCompany.name, active: true })
        .select()
        .single();

      if (error) throw error;

      if (selectedCategoryIds.length > 0) {
        const rows = selectedCategoryIds.map((categoryId) => ({
          category_id: categoryId, user_id: userId, item_type: 'company', item_id: data.id,
        }));
        const { error: catError } = await supabase.from('category_items').insert(rows);
        if (catError) throw catError;
      }

      setNewCompany({ url: '', name: '' });
      setSelectedCategoryIds([]);
      setShowForm(false);
      loadCompanies();
    } catch (err) {
      setError(err.message);
    }
  };
```

- [ ] **Step 5: Add the selector to the single-add form**

Find:

```jsx
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">URL de LinkedIn</label>
                <input
                  type="url"
                  value={newCompany.url}
                  onChange={(e) => setNewCompany({ ...newCompany, url: e.target.value })}
                  className={input}
                  placeholder="https://www.linkedin.com/company/microsoft/"
                  required
                />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                Agregar Empresa
              </button>
            </form>
```

Replace with:

```jsx
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">URL de LinkedIn</label>
                <input
                  type="url"
                  value={newCompany.url}
                  onChange={(e) => setNewCompany({ ...newCompany, url: e.target.value })}
                  className={input}
                  placeholder="https://www.linkedin.com/company/microsoft/"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Categorías (opcional)</label>
                <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                Agregar Empresa
              </button>
            </form>
```

- [ ] **Step 6: Show category tags on each row**

Find:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-800 truncate">{company.name}</h3>
                  <p className="text-sm text-gray-500 truncate">{company.url}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {company.active ? '● Activa' : '○ Inactiva'}
                  </p>
                </div>
```

Replace with:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-800 truncate">{company.name}</h3>
                  <p className="text-sm text-gray-500 truncate">{company.url}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {company.active ? '● Activa' : '○ Inactiva'}
                  </p>
                  {categoryNamesByItem[company.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[company.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
```

- [ ] **Step 7: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 8: Commit**

```bash
git add src/components/EmpresasTab.jsx
git commit -m "feat(categorias): add category selector and tags to Empresas"
```

---

## Task 4: Wire categories into `PersonasTab.jsx` (develop)

**Files:**
- Modify: `src/components/PersonasTab.jsx`

**Interfaces:**
- Consumes: `CategoryMultiSelect` from Task 2.

- [ ] **Step 1: Add the import**

Find:

```jsx
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
```

Replace with:

```jsx
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import CategoryMultiSelect from './CategoryMultiSelect';
```

- [ ] **Step 2: Add state**

Find:

```jsx
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage]           = useState(0);

  useEffect(() => { loadPeople(); }, [userId]);
```

Replace with:

```jsx
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage]           = useState(0);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});

  useEffect(() => { loadPeople(); }, [userId]);
```

- [ ] **Step 3: Load category names for the loaded people**

Find:

```jsx
  const loadPeople = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('target_people')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setPeople(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
```

Replace with:

```jsx
  const loadPeople = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('target_people')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setPeople(data || []);
      await loadCategoryNames((data || []).map((p) => p.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadCategoryNames = async (personIds) => {
    if (personIds.length === 0) { setCategoryNamesByItem({}); return; }
    const { data } = await supabase
      .from('category_items')
      .select('item_id, categories(name)')
      .eq('user_id', userId)
      .eq('item_type', 'person')
      .in('item_id', personIds);
    const map = {};
    (data || []).forEach((row) => {
      if (!row.categories) return;
      if (!map[row.item_id]) map[row.item_id] = [];
      map[row.item_id].push(row.categories.name);
    });
    setCategoryNamesByItem(map);
  };
```

- [ ] **Step 4: Save category associations when a person is added**

Find:

```jsx
    try {
      const { error } = await supabase
        .from('target_people')
        .insert({ user_id: userId, url: newPerson.url, name: newPerson.name, active: true });
      if (error) throw error;
      setNewPerson({ url: '', name: '' });
      setShowForm(false);
      loadPeople();
    } catch (err) { setError(err.message); }
  };
```

Replace with:

```jsx
    try {
      const { data, error } = await supabase
        .from('target_people')
        .insert({ user_id: userId, url: newPerson.url, name: newPerson.name, active: true })
        .select()
        .single();
      if (error) throw error;

      if (selectedCategoryIds.length > 0) {
        const rows = selectedCategoryIds.map((categoryId) => ({
          category_id: categoryId, user_id: userId, item_type: 'person', item_id: data.id,
        }));
        const { error: catError } = await supabase.from('category_items').insert(rows);
        if (catError) throw catError;
      }

      setNewPerson({ url: '', name: '' });
      setSelectedCategoryIds([]);
      setShowForm(false);
      loadPeople();
    } catch (err) { setError(err.message); }
  };
```

- [ ] **Step 5: Add the selector to the single-add form**

Find:

```jsx
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">URL de LinkedIn</label>
                <input type="url" value={newPerson.url}
                  onChange={(e) => setNewPerson({ ...newPerson, url: e.target.value })}
                  className={input}
                  placeholder="https://www.linkedin.com/in/johndoe/" required />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                Agregar Persona
              </button>
            </form>
```

Replace with:

```jsx
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">URL de LinkedIn</label>
                <input type="url" value={newPerson.url}
                  onChange={(e) => setNewPerson({ ...newPerson, url: e.target.value })}
                  className={input}
                  placeholder="https://www.linkedin.com/in/johndoe/" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Categorías (opcional)</label>
                <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                Agregar Persona
              </button>
            </form>
```

- [ ] **Step 6: Show category tags on each row**

Find:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-800">{person.name}</h3>
                  <p className="text-sm text-gray-500 truncate">{person.url}</p>
                  <p className="text-xs text-gray-400 mt-1">{person.active ? '● Activa' : '○ Inactiva'}</p>
                </div>
```

Replace with:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-800">{person.name}</h3>
                  <p className="text-sm text-gray-500 truncate">{person.url}</p>
                  <p className="text-xs text-gray-400 mt-1">{person.active ? '● Activa' : '○ Inactiva'}</p>
                  {categoryNamesByItem[person.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[person.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
```

- [ ] **Step 7: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 8: Commit**

```bash
git add src/components/PersonasTab.jsx
git commit -m "feat(categorias): add category selector and tags to Personas"
```

---

## Task 5: Wire categories into `TerminosTab.jsx` (develop)

**Files:**
- Modify: `src/components/TerminosTab.jsx`

**Interfaces:**
- Consumes: `CategoryMultiSelect` from Task 2.

- [ ] **Step 1: Add the import**

Find:

```jsx
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
```

Replace with:

```jsx
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import CategoryMultiSelect from './CategoryMultiSelect';
```

- [ ] **Step 2: Add state**

Find:

```jsx
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    loadTerms();
  }, [userId]);
```

Replace with:

```jsx
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});

  useEffect(() => {
    loadTerms();
  }, [userId]);
```

- [ ] **Step 3: Load category names for the loaded terms**

Find:

```jsx
  const loadTerms = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('target_search_terms')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTerms(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
```

Replace with:

```jsx
  const loadTerms = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('target_search_terms')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTerms(data || []);
      await loadCategoryNames((data || []).map((t) => t.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadCategoryNames = async (termIds) => {
    if (termIds.length === 0) { setCategoryNamesByItem({}); return; }
    const { data } = await supabase
      .from('category_items')
      .select('item_id, categories(name)')
      .eq('user_id', userId)
      .eq('item_type', 'term')
      .in('item_id', termIds);
    const map = {};
    (data || []).forEach((row) => {
      if (!row.categories) return;
      if (!map[row.item_id]) map[row.item_id] = [];
      map[row.item_id].push(row.categories.name);
    });
    setCategoryNamesByItem(map);
  };
```

- [ ] **Step 4: Save category associations when a term is added**

Find:

```jsx
    try {
      const { error } = await supabase
        .from('target_search_terms')
        .insert({ user_id: userId, term: trimmed, active: true });

      if (error) throw error;
      setNewTerm('');
      setShowForm(false);
      loadTerms();
    } catch (err) {
      setError(err.message);
    }
  };
```

Replace with:

```jsx
    try {
      const { data, error } = await supabase
        .from('target_search_terms')
        .insert({ user_id: userId, term: trimmed, active: true })
        .select()
        .single();

      if (error) throw error;

      if (selectedCategoryIds.length > 0) {
        const rows = selectedCategoryIds.map((categoryId) => ({
          category_id: categoryId, user_id: userId, item_type: 'term', item_id: data.id,
        }));
        const { error: catError } = await supabase.from('category_items').insert(rows);
        if (catError) throw catError;
      }

      setNewTerm('');
      setSelectedCategoryIds([]);
      setShowForm(false);
      loadTerms();
    } catch (err) {
      setError(err.message);
    }
  };
```

- [ ] **Step 5: Add the selector to the add form**

Find:

```jsx
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Término de búsqueda</label>
              <input
                type="text"
                value={newTerm}
                onChange={(e) => setNewTerm(e.target.value)}
                className={input}
                placeholder="Ej: inteligencia artificial"
                required
              />
            </div>
            <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
              Agregar Término
            </button>
          </form>
```

Replace with:

```jsx
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Término de búsqueda</label>
              <input
                type="text"
                value={newTerm}
                onChange={(e) => setNewTerm(e.target.value)}
                className={input}
                placeholder="Ej: inteligencia artificial"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Categorías (opcional)</label>
              <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
            </div>
            <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
              Agregar Término
            </button>
          </form>
```

- [ ] **Step 6: Show category tags on each row**

Find:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-800 truncate">{term.term}</h3>
                  <p className="text-xs text-gray-400 mt-1">
                    {term.active ? '● Activo' : '○ Inactivo'}
                  </p>
                </div>
```

Replace with:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-800 truncate">{term.term}</h3>
                  <p className="text-xs text-gray-400 mt-1">
                    {term.active ? '● Activo' : '○ Inactivo'}
                  </p>
                  {categoryNamesByItem[term.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[term.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
```

- [ ] **Step 7: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 8: Commit**

```bash
git add src/components/TerminosTab.jsx
git commit -m "feat(categorias): add category selector and tags to Términos"
```

---

## Task 6: `CategoriasTab.jsx` management screen + `Dashboard.jsx` wiring (develop)

**Files:**
- Create: `src/components/CategoriasTab.jsx`
- Modify: `src/components/Dashboard.jsx`

**Interfaces:**
- Produces: `export default function CategoriasTab({ userId })`, consumed by `Dashboard.jsx`.

- [ ] **Step 1: Write `CategoriasTab.jsx`**

Mirrors `ListasTab.jsx`'s CRUD pattern (create / rename inline / delete with confirmation), using the `category_items(count)` embedded-count trick (works because `category_id` is a real FK, unlike the polymorphic `item_id`).

```jsx
import { useState, useEffect } from 'react';
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';

export default function CategoriasTab({ userId }) {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { loadCategories(); }, [userId]);

  const loadCategories = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('categories')
      .select('*, category_items(count)')
      .eq('user_id', userId)
      .order('name');
    setCategories(data || []);
    setLoading(false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    setError('');
    const { error } = await supabase.from('categories').insert({ user_id: userId, name: trimmed });
    if (error) {
      setError(error.message.includes('duplicate') ? 'Ya tienes una categoría con ese nombre' : error.message);
      return;
    }
    setNewName('');
    setShowNewForm(false);
    loadCategories();
  };

  const handleRename = async (id) => {
    if (!editingName.trim()) return;
    await supabase.from('categories').update({ name: editingName.trim() }).eq('id', id).eq('user_id', userId);
    setEditingId(null);
    loadCategories();
  };

  const handleDelete = async (id, count) => {
    const message = count > 0
      ? `Esta categoría tiene ${count} elemento${count !== 1 ? 's' : ''} asociado${count !== 1 ? 's' : ''}, ¿eliminar igual?`
      : '¿Eliminar esta categoría?';
    if (!confirm(message)) return;
    await supabase.from('categories').delete().eq('id', id).eq('user_id', userId);
    loadCategories();
  };

  if (loading) return <div className="flex items-center justify-center py-16"><Spinner /></div>;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Categorías"
        meta={`${categories.length}`}
        actions={
          <button onClick={() => { setShowNewForm(!showNewForm); setError(''); }} className={btn.primary}>
            {showNewForm ? 'Cancelar' : '+ Nueva categoría'}
          </button>
        }
      />

      {error && <div className="px-3 py-2.5 rounded-md bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>}

      {showNewForm && (
        <form onSubmit={handleCreate} className="bg-white rounded-xl border border-gray-200 p-4 flex gap-2">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nombre de la categoría"
            className={`${input} flex-1`}
            required
          />
          <button type="submit" className={btn.primary}>Crear</button>
        </form>
      )}

      {categories.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500 text-sm">
          No tienes categorías creadas aún
        </div>
      ) : (
        <div className="space-y-2">
          {categories.map((cat) => {
            const count = cat.category_items?.[0]?.count ?? 0;
            return (
              <div key={cat.id} className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center gap-3">
                {editingId === cat.id ? (
                  <input
                    autoFocus
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleRename(cat.id); if (e.key === 'Escape') setEditingId(null); }}
                    onBlur={() => handleRename(cat.id)}
                    className={`${input} flex-1`}
                  />
                ) : (
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{cat.name}</p>
                    <p className="text-xs text-gray-400">{count} elemento{count !== 1 ? 's' : ''}</p>
                  </div>
                )}

                <div className="flex gap-1 shrink-0">
                  {editingId !== cat.id && (
                    <button
                      onClick={() => { setEditingId(cat.id); setEditingName(cat.name); }}
                      className="p-1.5 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                      title="Renombrar"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                      </svg>
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(cat.id, count)}
                    className="p-1.5 rounded text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                    title="Eliminar"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Wire it into `Dashboard.jsx`**

Add the import — find:

```jsx
import EmpresasTab from './EmpresasTab';
import PersonasTab from './PersonasTab';
import TerminosTab from './TerminosTab';
import ConfigTab from './ConfigTab';
```

Replace with:

```jsx
import EmpresasTab from './EmpresasTab';
import PersonasTab from './PersonasTab';
import TerminosTab from './TerminosTab';
import CategoriasTab from './CategoriasTab';
import ConfigTab from './ConfigTab';
```

Add the nav entry — find:

```jsx
  { id: 'terminos', label: 'Términos',       icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.35-5.65a7 7 0 11-14 0 7 7 0 0114 0z"/>
    </svg>
  )},
  { id: 'stats',    label: 'Estadísticas',   icon: (
```

Replace with:

```jsx
  { id: 'terminos', label: 'Términos',       icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.35-5.65a7 7 0 11-14 0 7 7 0 0114 0z"/>
    </svg>
  )},
  { id: 'categorias', label: 'Categorías',   icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5.586a1 1 0 01.707.293l6.414 6.414a1 1 0 010 1.414l-8.586 8.586a1 1 0 01-1.414 0L3.293 13.293a1 1 0 010-1.414L7 3z"/>
    </svg>
  )},
  { id: 'stats',    label: 'Estadísticas',   icon: (
```

Add the render line — find:

```jsx
          {activeTab === 'terminos' && <TerminosTab userId={session.user.id} />}
          {activeTab === 'config'   && <ConfigTab   userId={session.user.id} />}
```

Replace with:

```jsx
          {activeTab === 'terminos' && <TerminosTab userId={session.user.id} />}
          {activeTab === 'categorias' && <CategoriasTab userId={session.user.id} />}
          {activeTab === 'config'   && <ConfigTab   userId={session.user.id} />}
```

- [ ] **Step 3: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/CategoriasTab.jsx src/components/Dashboard.jsx
git commit -m "feat(categorias): add Categorías management tab"
```

---

## Task 7: Manual verification (develop)

**Files:** none (verification only)

- [ ] **Step 1: Start the dev server**

```bash
npm run dev
```

- [ ] **Step 2: Create categories from Settings-adjacent tab and from an add form**

Log in, click **Categorías** in the sidebar, create "Clientes" and "Competidores". Then go to **Empresas**, click **+ Agregar**, fill in a company, open the category selector, confirm both categories appear as checkboxes, select "Clientes", also type "Asociaciones" in the quick-create field and click **+** — confirm it appears checked immediately without losing the name/URL already typed. Submit.

- [ ] **Step 3: Confirm tags and cross-entity behavior**

Confirm the new company row shows both "Clientes" and "Asociaciones" tags. Go to **Personas** and **Términos**, confirm "Asociaciones" (created from the Empresas form) is available in their own category selectors too (categories are shared across all three entity types, scoped only by user).

- [ ] **Step 4: Rename and delete**

In **Categorías**, rename "Competidores" to "Rivales" (click the pencil icon, edit, press Enter), confirm it updates. Delete "Clientes" — since it has 1 associated item, confirm the dialog says so; confirm, and check back on **Empresas** that the tag disappeared from that company's row.

- [ ] **Step 5: Verify RLS**

In the Supabase SQL Editor (service role, bypasses RLS — for inspection only):

```sql
SELECT c.name, ci.item_type, ci.item_id FROM categories c
JOIN category_items ci ON ci.category_id = c.id
WHERE c.user_id = '<your user id>';
```

Expected: only rows belonging to your own test account.

---

## Task 8: Merge `develop` into `main`

**Files:** none (git operation only)

- [ ] **Step 1: Switch to `main` and merge**

```bash
git checkout main
git merge develop --no-edit
```

Expected: clean merge. If conflicts appear in `PostsTab.jsx` or elsewhere from unrelated prior work, resolve by keeping both sides' changes (this plan's diff doesn't touch `PostsTab.jsx`).

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 3: Push**

```bash
git push origin main
```

This deploys to production via Vercel. The `categories`/`category_items` migration (Task 1) must be applied to the production Supabase project before or immediately after this deploy, or the new Categorías tab will error on open.

---

## Task 9: Cherry-pick the migration to `v2`

**Files:**
- Create (on `v2`): `supabase/migrations/20260804_create_categories.sql` (identical content to Task 1)

- [ ] **Step 1: Switch to `v2`, restoring any pending stash for the demo file**

```bash
git checkout v2
git stash list
```

If a stash exists for `public/demo/inteligencia-competitiva-qsr-9b4t2k.html` (check its message — it should be the most recent, at `stash@{0}`), restore it:

```bash
git stash pop
```

Do not touch any other stash entries.

- [ ] **Step 2: Cherry-pick the Task 1 migration commit**

```bash
git log develop --oneline --grep="create categories and category_items"
git cherry-pick <sha-from-above>
```

Expected: applies cleanly (new file, no conflict).

- [ ] **Step 3: Verify**

```bash
git show --stat HEAD
```

Expected: shows `supabase/migrations/20260804_create_categories.sql` as the only file in the commit. Content identical to `develop`'s copy (`diff <(git show develop:supabase/migrations/20260804_create_categories.sql) <(git show v2:supabase/migrations/20260804_create_categories.sql)` should produce no output).

---

## Task 10: `CategoryMultiSelect.jsx` (v2)

**Files:**
- Create: `src/components/CategoryMultiSelect.jsx`
- Modify: `src/i18n/locales/es.json`
- Modify: `src/i18n/locales/en.json`

**Interfaces:**
- Consumes: `useTranslation` from `react-i18next`; `input` from `./ui.jsx`; `supabase` from `../supabaseClient`.
- Produces: `export default function CategoryMultiSelect({ userId, selectedIds, onChange })`, same contract as the `develop` version. Consumed by Tasks 11-13.

- [ ] **Step 1: Add i18n keys to `src/i18n/locales/es.json`**

At line 7, find:

```json
    "lists": "Listas",
    "terms": "Términos",
```

Replace with:

```json
    "lists": "Listas",
    "terms": "Términos",
    "categories": "Categorías",
```

In the `configSection` block, find:

```json
    "termsSub": "Términos de búsqueda",
```

Replace with:

```json
    "termsSub": "Términos de búsqueda",
    "categoriesSub": "Categorías personalizadas",
```

Right after the `"lists": { ... }` block closes (before `"config": {`), insert a new top-level `categories` object:

```json
  "categories": {
    "title": "Categorías",
    "add": "+ Nueva categoría",
    "cancel": "Cancelar",
    "create": "Crear",
    "namePlaceholder": "Nombre de la categoría",
    "noCategories": "No tienes categorías creadas aún",
    "rename": "Renombrar",
    "delete": "Eliminar",
    "confirmDelete": "¿Eliminar esta categoría?",
    "confirmDeleteWithCount_one": "Esta categoría tiene {{count}} elemento asociado, ¿eliminar igual?",
    "confirmDeleteWithCount_other": "Esta categoría tiene {{count}} elementos asociados, ¿eliminar igual?",
    "items_one": "{{count}} elemento",
    "items_other": "{{count}} elementos",
    "noneSelected": "Sin categoría",
    "nSelected_one": "{{count}} categoría seleccionada",
    "nSelected_other": "{{count}} categorías seleccionadas",
    "noneYet": "No tienes categorías todavía",
    "newPlaceholder": "Nueva categoría...",
    "duplicateName": "Ya tienes una categoría con ese nombre",
    "fieldLabel": "Categorías (opcional)"
  },
```

- [ ] **Step 2: Add the mirrored i18n keys to `src/i18n/locales/en.json`**

Same three edits as Step 1:

`nav`: add `"categories": "Categories"` after `"terms": "Terms",`.

`configSection`: add `"categoriesSub": "Custom categories"` after `"termsSub": "Search terms",`.

New `categories` object:

```json
  "categories": {
    "title": "Categories",
    "add": "+ New category",
    "cancel": "Cancel",
    "create": "Create",
    "namePlaceholder": "Category name",
    "noCategories": "You haven't created any categories yet",
    "rename": "Rename",
    "delete": "Delete",
    "confirmDelete": "Delete this category?",
    "confirmDeleteWithCount_one": "This category has {{count}} associated item, delete anyway?",
    "confirmDeleteWithCount_other": "This category has {{count}} associated items, delete anyway?",
    "items_one": "{{count}} item",
    "items_other": "{{count}} items",
    "noneSelected": "No category",
    "nSelected_one": "{{count}} category selected",
    "nSelected_other": "{{count}} categories selected",
    "noneYet": "You don't have any categories yet",
    "newPlaceholder": "New category...",
    "duplicateName": "You already have a category with that name",
    "fieldLabel": "Categories (optional)"
  },
```

- [ ] **Step 3: Write `src/components/CategoryMultiSelect.jsx`**

```jsx
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { input } from './ui.jsx';
import { supabase } from '../supabaseClient';

export default function CategoryMultiSelect({ userId, selectedIds, onChange }) {
  const { t } = useTranslation();
  const [categories, setCategories] = useState([]);
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadCategories();
  }, [userId]);

  const loadCategories = async () => {
    const { data } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', userId)
      .order('name');
    setCategories(data || []);
  };

  const toggle = (id) => {
    if (selectedIds.includes(id)) onChange(selectedIds.filter((x) => x !== id));
    else onChange([...selectedIds, id]);
  };

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setError('');
    setCreating(true);
    try {
      const { data, error } = await supabase
        .from('categories')
        .insert({ user_id: userId, name: trimmed })
        .select()
        .single();
      if (error) throw error;
      setCategories((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
      onChange([...selectedIds, data.id]);
      setNewName('');
    } catch (err) {
      setError(err.message.includes('duplicate') ? t('categories.duplicateName') : err.message);
    } finally {
      setCreating(false);
    }
  };

  const label = selectedIds.length === 0
    ? t('categories.noneSelected')
    : t('categories.nSelected', { count: selectedIds.length });

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`${input} text-left flex items-center justify-between`}
      >
        <span>{label}</span>
        <svg className="w-4 h-4 text-mut" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/>
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute z-50 mt-1 w-full bg-panel border border-line rounded-lg shadow-lg p-2 max-h-64 overflow-y-auto">
            {categories.length === 0 ? (
              <p className="text-xs text-mut px-2 py-1.5">{t('categories.noneYet')}</p>
            ) : (
              <div className="space-y-0.5 mb-2">
                {categories.map((cat) => {
                  const active = selectedIds.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggle(cat.id)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-panel2 transition text-left"
                    >
                      <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        active ? 'bg-acc border-acc text-white' : 'border-line'
                      }`}>
                        {active && (
                          <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 12 12"><path d="M10 3L5 8.5 2 5.5l-.7.7L5 10l5.7-7.3z"/></svg>
                        )}
                      </span>
                      <span className="text-sm text-ink truncate">{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="border-t border-line pt-2">
              {error && <p className="text-xs text-bad mb-1">{error}</p>}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreate(); } }}
                  placeholder={t('categories.newPlaceholder')}
                  className="flex-1 px-2 py-1 text-sm border border-line rounded-md bg-panel text-ink focus:outline-none focus:ring-1 focus:ring-acc"
                />
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={creating || !newName.trim()}
                  className="px-2 py-1 bg-acc text-white text-xs rounded-md hover:bg-acc-deep disabled:opacity-50 transition"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
```

Same nested-`<form>` avoidance as the `develop` version — the quick-create input/button use `type="button"`/`onKeyDown`, not a nested `<form>`, since this component is embedded inside each tab's own add form (Tasks 11-13).

- [ ] **Step 4: Verify**

Run: `npm run build`
Expected: build succeeds with no errors.

Run: `node -e "JSON.parse(require('fs').readFileSync('src/i18n/locales/es.json'))" && node -e "JSON.parse(require('fs').readFileSync('src/i18n/locales/en.json'))"`
Expected: no output (both valid JSON).

- [ ] **Step 5: Commit**

```bash
git add src/components/CategoryMultiSelect.jsx src/i18n/locales/es.json src/i18n/locales/en.json
git commit -m "feat(categorias): add CategoryMultiSelect component (i18n, tokens)"
```

---

## Task 11: Wire categories into `EmpresasTab.jsx` (v2)

**Files:**
- Modify: `src/components/EmpresasTab.jsx`

**Interfaces:**
- Consumes: `CategoryMultiSelect` from Task 10 (`{ userId, selectedIds, onChange }`); `t('categories.fieldLabel')`.

- [ ] **Step 1: Add the import**

Find:

```jsx
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import AddToListDropdown from './AddToListDropdown';
```

Replace with:

```jsx
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import AddToListDropdown from './AddToListDropdown';
import CategoryMultiSelect from './CategoryMultiSelect';
```

- [ ] **Step 2: Add state**

Find:

```jsx
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [totalUrlsCount, setTotalUrlsCount] = useState(0);
```

Replace with:

```jsx
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [totalUrlsCount, setTotalUrlsCount] = useState(0);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});
```

- [ ] **Step 3: Load category names for the loaded companies**

Find:

```jsx
      if (error) throw error;
      setCompanies(data || []);
      await loadTotalUrlsCount();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };
```

Replace with:

```jsx
      if (error) throw error;
      setCompanies(data || []);
      await loadTotalUrlsCount();
      await loadCategoryNames((data || []).map((c) => c.id));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const loadCategoryNames = async (companyIds) => {
    if (companyIds.length === 0) { setCategoryNamesByItem({}); return; }
    const { data } = await supabase
      .from('category_items')
      .select('item_id, categories(name)')
      .eq('user_id', userId)
      .eq('item_type', 'company')
      .in('item_id', companyIds);
    const map = {};
    (data || []).forEach((row) => {
      if (!row.categories) return;
      if (!map[row.item_id]) map[row.item_id] = [];
      map[row.item_id].push(row.categories.name);
    });
    setCategoryNamesByItem(map);
  };
```

- [ ] **Step 4: Save category associations when a company is added**

Find:

```jsx
    try {
      const { error } = await supabase
        .from('target_companies')
        .insert({ user_id: userId, url: newCompany.url, name: newCompany.name, active: true });

      if (error) throw error;
      setNewCompany({ url: '', name: '' });
      setShowForm(false);
      loadCompanies();
    } catch (err) {
      setError(friendlyError(err));
    }
  };
```

Replace with:

```jsx
    try {
      const { data, error } = await supabase
        .from('target_companies')
        .insert({ user_id: userId, url: newCompany.url, name: newCompany.name, active: true })
        .select()
        .single();

      if (error) throw error;

      if (selectedCategoryIds.length > 0) {
        const rows = selectedCategoryIds.map((categoryId) => ({
          category_id: categoryId, user_id: userId, item_type: 'company', item_id: data.id,
        }));
        const { error: catError } = await supabase.from('category_items').insert(rows);
        if (catError) throw catError;
      }

      setNewCompany({ url: '', name: '' });
      setSelectedCategoryIds([]);
      setShowForm(false);
      loadCompanies();
    } catch (err) {
      setError(friendlyError(err));
    }
  };
```

- [ ] **Step 5: Add the selector to the single-add form**

Find:

```jsx
              <div>
                <label className="block text-sm font-medium text-ink2 mb-2">{t('companies.urlLabel')}</label>
                <input
                  type="url"
                  value={newCompany.url}
                  onChange={(e) => setNewCompany({ ...newCompany, url: e.target.value })}
                  className={input}
                  placeholder="https://www.linkedin.com/company/microsoft/"
                  required
                />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                {t('companies.addBtn')}
              </button>
            </form>
```

Replace with:

```jsx
              <div>
                <label className="block text-sm font-medium text-ink2 mb-2">{t('companies.urlLabel')}</label>
                <input
                  type="url"
                  value={newCompany.url}
                  onChange={(e) => setNewCompany({ ...newCompany, url: e.target.value })}
                  className={input}
                  placeholder="https://www.linkedin.com/company/microsoft/"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink2 mb-2">{t('categories.fieldLabel')}</label>
                <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                {t('companies.addBtn')}
              </button>
            </form>
```

- [ ] **Step 6: Show category tags on each row**

Find:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-ink truncate">{company.name}</h3>
                  <p className="text-sm text-mut truncate">{company.url}</p>
                  <p className="text-xs text-mut mt-1">
                    {company.active ? `● ${t('companies.active')}` : `○ ${t('companies.inactive')}`}
                  </p>
                </div>
```

Replace with:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-ink truncate">{company.name}</h3>
                  <p className="text-sm text-mut truncate">{company.url}</p>
                  <p className="text-xs text-mut mt-1">
                    {company.active ? `● ${t('companies.active')}` : `○ ${t('companies.inactive')}`}
                  </p>
                  {categoryNamesByItem[company.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[company.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-panel2 text-ink2">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
```

- [ ] **Step 7: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 8: Commit**

```bash
git add src/components/EmpresasTab.jsx
git commit -m "feat(categorias): add category selector and tags to Empresas (v2)"
```

---

## Task 12: Wire categories into `PersonasTab.jsx` (v2)

**Files:**
- Modify: `src/components/PersonasTab.jsx`

**Interfaces:**
- Consumes: `CategoryMultiSelect` from Task 10; `t('categories.fieldLabel')`.

- [ ] **Step 1: Add the import**

Find:

```jsx
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import AddToListDropdown from './AddToListDropdown';
```

Replace with:

```jsx
import { btn, input, Icon, Spinner, Pagination, EmptyState, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import AddToListDropdown from './AddToListDropdown';
import CategoryMultiSelect from './CategoryMultiSelect';
```

- [ ] **Step 2: Add state**

Find:

```jsx
  const [page, setPage]           = useState(0);
  const [totalUrlsCount, setTotalUrlsCount] = useState(0);
```

Replace with:

```jsx
  const [page, setPage]           = useState(0);
  const [totalUrlsCount, setTotalUrlsCount] = useState(0);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});
```

- [ ] **Step 3: Load category names for the loaded people**

Find:

```jsx
      if (error) throw error;
      setPeople(data || []);
      await loadTotalUrlsCount();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };
```

Replace with:

```jsx
      if (error) throw error;
      setPeople(data || []);
      await loadTotalUrlsCount();
      await loadCategoryNames((data || []).map((p) => p.id));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const loadCategoryNames = async (personIds) => {
    if (personIds.length === 0) { setCategoryNamesByItem({}); return; }
    const { data } = await supabase
      .from('category_items')
      .select('item_id, categories(name)')
      .eq('user_id', userId)
      .eq('item_type', 'person')
      .in('item_id', personIds);
    const map = {};
    (data || []).forEach((row) => {
      if (!row.categories) return;
      if (!map[row.item_id]) map[row.item_id] = [];
      map[row.item_id].push(row.categories.name);
    });
    setCategoryNamesByItem(map);
  };
```

- [ ] **Step 4: Save category associations when a person is added**

Find:

```jsx
    try {
      const { error } = await supabase
        .from('target_people')
        .insert({ user_id: userId, url: newPerson.url, name: newPerson.name, active: true });
      if (error) throw error;
      setNewPerson({ url: '', name: '' });
      setShowForm(false);
      loadPeople();
    } catch (err) { setError(friendlyError(err)); }
  };
```

Replace with:

```jsx
    try {
      const { data, error } = await supabase
        .from('target_people')
        .insert({ user_id: userId, url: newPerson.url, name: newPerson.name, active: true })
        .select()
        .single();
      if (error) throw error;

      if (selectedCategoryIds.length > 0) {
        const rows = selectedCategoryIds.map((categoryId) => ({
          category_id: categoryId, user_id: userId, item_type: 'person', item_id: data.id,
        }));
        const { error: catError } = await supabase.from('category_items').insert(rows);
        if (catError) throw catError;
      }

      setNewPerson({ url: '', name: '' });
      setSelectedCategoryIds([]);
      setShowForm(false);
      loadPeople();
    } catch (err) { setError(friendlyError(err)); }
  };
```

- [ ] **Step 5: Add the selector to the single-add form**

Find:

```jsx
              <div>
                <label className="block text-sm font-medium text-ink2 mb-2">{t('people.urlLabel')}</label>
                <input type="url" value={newPerson.url}
                  onChange={(e) => setNewPerson({ ...newPerson, url: e.target.value })}
                  className={input}
                  placeholder="https://www.linkedin.com/in/johndoe/" required />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                {t('people.addBtn')}
              </button>
            </form>
```

Replace with:

```jsx
              <div>
                <label className="block text-sm font-medium text-ink2 mb-2">{t('people.urlLabel')}</label>
                <input type="url" value={newPerson.url}
                  onChange={(e) => setNewPerson({ ...newPerson, url: e.target.value })}
                  className={input}
                  placeholder="https://www.linkedin.com/in/johndoe/" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink2 mb-2">{t('categories.fieldLabel')}</label>
                <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
              </div>
              <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
                {t('people.addBtn')}
              </button>
            </form>
```

- [ ] **Step 6: Show category tags on each row**

Find:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-ink">{person.name}</h3>
                  <p className="text-sm text-mut truncate">{person.url}</p>
                  <p className="text-xs text-mut mt-1">{person.active ? `● ${t('people.active')}` : `○ ${t('people.inactive')}`}</p>
                </div>
```

Replace with:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-ink">{person.name}</h3>
                  <p className="text-sm text-mut truncate">{person.url}</p>
                  <p className="text-xs text-mut mt-1">{person.active ? `● ${t('people.active')}` : `○ ${t('people.inactive')}`}</p>
                  {categoryNamesByItem[person.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[person.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-panel2 text-ink2">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
```

- [ ] **Step 7: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 8: Commit**

```bash
git add src/components/PersonasTab.jsx
git commit -m "feat(categorias): add category selector and tags to Personas (v2)"
```

---

## Task 13: Wire categories into `TerminosTab.jsx` (v2)

**Files:**
- Modify: `src/components/TerminosTab.jsx`

**Interfaces:**
- Consumes: `CategoryMultiSelect` from Task 10; `t('categories.fieldLabel')`.

- [ ] **Step 1: Add the import**

Find:

```jsx
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
```

Replace with:

```jsx
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';
import CategoryMultiSelect from './CategoryMultiSelect';
```

- [ ] **Step 2: Add state**

Find:

```jsx
  const [page, setPage] = useState(0);
  const [totalUrlsCount, setTotalUrlsCount] = useState(0);
```

Replace with:

```jsx
  const [page, setPage] = useState(0);
  const [totalUrlsCount, setTotalUrlsCount] = useState(0);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [categoryNamesByItem, setCategoryNamesByItem] = useState({});
```

- [ ] **Step 3: Load category names for the loaded terms**

Find:

```jsx
      if (error) throw error;
      setTerms(data || []);
      await loadTotalUrlsCount();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };
```

Replace with:

```jsx
      if (error) throw error;
      setTerms(data || []);
      await loadTotalUrlsCount();
      await loadCategoryNames((data || []).map((t) => t.id));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const loadCategoryNames = async (termIds) => {
    if (termIds.length === 0) { setCategoryNamesByItem({}); return; }
    const { data } = await supabase
      .from('category_items')
      .select('item_id, categories(name)')
      .eq('user_id', userId)
      .eq('item_type', 'term')
      .in('item_id', termIds);
    const map = {};
    (data || []).forEach((row) => {
      if (!row.categories) return;
      if (!map[row.item_id]) map[row.item_id] = [];
      map[row.item_id].push(row.categories.name);
    });
    setCategoryNamesByItem(map);
  };
```

- [ ] **Step 4: Save category associations when a term is added**

Find:

```jsx
    try {
      const { error } = await supabase
        .from('target_search_terms')
        .insert({ user_id: userId, term: trimmed, active: true });

      if (error) throw error;
      setNewTerm('');
      setShowForm(false);
      loadTerms();
    } catch (err) {
      setError(friendlyError(err));
    }
  };
```

Replace with:

```jsx
    try {
      const { data, error } = await supabase
        .from('target_search_terms')
        .insert({ user_id: userId, term: trimmed, active: true })
        .select()
        .single();

      if (error) throw error;

      if (selectedCategoryIds.length > 0) {
        const rows = selectedCategoryIds.map((categoryId) => ({
          category_id: categoryId, user_id: userId, item_type: 'term', item_id: data.id,
        }));
        const { error: catError } = await supabase.from('category_items').insert(rows);
        if (catError) throw catError;
      }

      setNewTerm('');
      setSelectedCategoryIds([]);
      setShowForm(false);
      loadTerms();
    } catch (err) {
      setError(friendlyError(err));
    }
  };
```

- [ ] **Step 5: Add the selector to the add form**

Find:

```jsx
            <div>
              <label className="block text-sm font-medium text-ink2 mb-2">{t('terms.termLabel')}</label>
              <input
                type="text"
                value={newTerm}
                onChange={(e) => setNewTerm(e.target.value)}
                className={input}
                placeholder="Ej: inteligencia artificial"
                required
              />
            </div>
            <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
              {t('terms.addBtn')}
            </button>
          </form>
```

Replace with:

```jsx
            <div>
              <label className="block text-sm font-medium text-ink2 mb-2">{t('terms.termLabel')}</label>
              <input
                type="text"
                value={newTerm}
                onChange={(e) => setNewTerm(e.target.value)}
                className={input}
                placeholder="Ej: inteligencia artificial"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink2 mb-2">{t('categories.fieldLabel')}</label>
              <CategoryMultiSelect userId={userId} selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
            </div>
            <button type="submit" className={`${btn.primary} w-full justify-center py-2`}>
              {t('terms.addBtn')}
            </button>
          </form>
```

- [ ] **Step 6: Show category tags on each row**

Find:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-ink truncate">{termRow.term}</h3>
                  <p className="text-xs text-mut mt-1">
                    {termRow.active ? `● ${t('terms.active')}` : `○ ${t('terms.inactive')}`}
                  </p>
                </div>
```

Replace with:

```jsx
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-ink truncate">{termRow.term}</h3>
                  <p className="text-xs text-mut mt-1">
                    {termRow.active ? `● ${t('terms.active')}` : `○ ${t('terms.inactive')}`}
                  </p>
                  {categoryNamesByItem[termRow.id]?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {categoryNamesByItem[termRow.id].map((name) => (
                        <span key={name} className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-panel2 text-ink2">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
```

- [ ] **Step 7: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 8: Commit**

```bash
git add src/components/TerminosTab.jsx
git commit -m "feat(categorias): add category selector and tags to Términos (v2)"
```

---

## Task 14: `CategoriasTab.jsx` + `ConfigSection.jsx` wiring (v2)

**Files:**
- Create: `src/components/CategoriasTab.jsx`
- Modify: `src/components/ConfigSection.jsx`

**Interfaces:**
- Produces: `export default function CategoriasTab({ userId })`, consumed by `ConfigSection.jsx`'s `renderPanel` switch.

- [ ] **Step 1: Write `CategoriasTab.jsx`**

Same CRUD logic as the `develop` version (Task 6), rewritten with i18next + design tokens, following `ListasTab.jsx`'s exact visual conventions.

```jsx
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';

export default function CategoriasTab({ userId }) {
  const { t } = useTranslation();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { loadCategories(); }, [userId]);

  const loadCategories = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('categories')
      .select('*, category_items(count)')
      .eq('user_id', userId)
      .order('name');
    setCategories(data || []);
    setLoading(false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    setError('');
    const { error } = await supabase.from('categories').insert({ user_id: userId, name: trimmed });
    if (error) {
      setError(error.message.includes('duplicate') ? t('categories.duplicateName') : error.message);
      return;
    }
    setNewName('');
    setShowNewForm(false);
    loadCategories();
  };

  const handleRename = async (id) => {
    if (!editingName.trim()) return;
    await supabase.from('categories').update({ name: editingName.trim() }).eq('id', id).eq('user_id', userId);
    setEditingId(null);
    loadCategories();
  };

  const handleDelete = async (id, count) => {
    const message = count > 0
      ? t('categories.confirmDeleteWithCount', { count })
      : t('categories.confirmDelete');
    if (!confirm(message)) return;
    await supabase.from('categories').delete().eq('id', id).eq('user_id', userId);
    loadCategories();
  };

  if (loading) return <div className="flex items-center justify-center py-16"><Spinner /></div>;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('categories.title')}
        meta={`${categories.length}`}
        actions={
          <button onClick={() => { setShowNewForm(!showNewForm); setError(''); }} className={btn.primary}>
            {showNewForm ? t('categories.cancel') : t('categories.add')}
          </button>
        }
      />

      {error && <div className="px-3 py-2.5 rounded-md bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] text-bad text-sm">{error}</div>}

      {showNewForm && (
        <form onSubmit={handleCreate} className="bg-panel rounded-xl border border-line p-4 flex gap-2">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t('categories.namePlaceholder')}
            className={`${input} flex-1`}
            required
          />
          <button type="submit" className={btn.primary}>{t('categories.create')}</button>
        </form>
      )}

      {categories.length === 0 ? (
        <div className="bg-panel rounded-xl border border-line p-8 text-center text-mut text-sm">
          {t('categories.noCategories')}
        </div>
      ) : (
        <div className="space-y-2">
          {categories.map((cat) => {
            const count = cat.category_items?.[0]?.count ?? 0;
            return (
              <div key={cat.id} className="bg-panel rounded-xl border border-line px-4 py-3 flex items-center gap-3">
                {editingId === cat.id ? (
                  <input
                    autoFocus
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleRename(cat.id); if (e.key === 'Escape') setEditingId(null); }}
                    onBlur={() => handleRename(cat.id)}
                    className={`${input} flex-1`}
                  />
                ) : (
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{cat.name}</p>
                    <p className="text-xs text-mut">{t('categories.items', { count })}</p>
                  </div>
                )}

                <div className="flex gap-1 shrink-0">
                  {editingId !== cat.id && (
                    <button
                      onClick={() => { setEditingId(cat.id); setEditingName(cat.name); }}
                      className="p-1.5 rounded text-mut hover:text-ink hover:bg-panel2 transition"
                      title={t('categories.rename')}
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                      </svg>
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(cat.id, count)}
                    className="p-1.5 rounded text-mut hover:text-bad hover:bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] transition"
                    title={t('categories.delete')}
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Wire it into `ConfigSection.jsx`**

Add the import — find:

```jsx
import TerminosTab from './TerminosTab';
import ListasTab from './ListasTab';
```

Replace with:

```jsx
import TerminosTab from './TerminosTab';
import CategoriasTab from './CategoriasTab';
import ListasTab from './ListasTab';
```

Add the icon constant — find:

```jsx
const TermsIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.35-5.65a7 7 0 11-14 0 7 7 0 0114 0z"/>
  </svg>
);
const ListIcon = (
```

Replace with:

```jsx
const TermsIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.35-5.65a7 7 0 11-14 0 7 7 0 0114 0z"/>
  </svg>
);
const CategoryIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5.586a1 1 0 01.707.293l6.414 6.414a1 1 0 010 1.414l-8.586 8.586a1 1 0 01-1.414 0L3.293 13.293a1 1 0 010-1.414L7 3z"/>
  </svg>
);
const ListIcon = (
```

Add the `items` array entry — find:

```jsx
    { id: 'terminos', titleKey: 'nav.terms',     subKey: 'configSection.termsSub',     icon: TermsIcon },
    { id: 'listas',   titleKey: 'nav.lists',     subKey: 'configSection.listsSub',     icon: ListIcon },
```

Replace with:

```jsx
    { id: 'terminos', titleKey: 'nav.terms',     subKey: 'configSection.termsSub',     icon: TermsIcon },
    { id: 'categorias', titleKey: 'nav.categories', subKey: 'configSection.categoriesSub', icon: CategoryIcon },
    { id: 'listas',   titleKey: 'nav.lists',     subKey: 'configSection.listsSub',     icon: ListIcon },
```

Add the `renderPanel` case — find:

```jsx
      case 'terminos': return <TerminosTab userId={userId} plan={plan} />;
      case 'listas':   return <ListasTab   userId={userId} />;
```

Replace with:

```jsx
      case 'terminos': return <TerminosTab userId={userId} plan={plan} />;
      case 'categorias': return <CategoriasTab userId={userId} />;
      case 'listas':   return <ListasTab   userId={userId} />;
```

- [ ] **Step 3: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/CategoriasTab.jsx src/components/ConfigSection.jsx
git commit -m "feat(categorias): add v2 Categorías sub-tab (i18n, tokens)"
```

---

## Task 15: Manual verification (v2)

**Files:** none (verification only)

- [ ] **Step 1: Start the dev server**

```bash
npm run dev
```

- [ ] **Step 2: Repeat the develop verification flow**

Same steps as Task 7 (create categories from Configuración → Categorías and from an add form, quick-create mid-form, confirm tags render, confirm categories are shared across Empresas/Personas/Términos, rename, delete-with-count-warning), but through `v2`'s Configuración sub-nav instead of a top-level sidebar tab. Confirm the empty popover state, the delete confirmation copy, and the "N categorías seleccionadas" label all render in Spanish; toggle the language switcher and confirm they render in English too.

- [ ] **Step 3: Verify RLS**

Same SQL check as Task 7 Step 5.

---

## Self-Review Notes

- **Spec coverage:** every spec section has a task — data model (Task 1/9), management screen (Tasks 6/14), multi-select + quick-create (Tasks 2/10), integration into the three add forms (Tasks 3-5/11-13), category loading per row (folded into each integration task's Step 3), branch parity (develop tasks 1-8, v2 tasks 9-15).
- **Type consistency:** `item_type` values (`'company'`, `'person'`, `'term'`) match exactly across the migration's CHECK constraint, every `loadCategoryNames`/`category_items.insert` call, and the DB migration itself. `CategoryMultiSelect`'s prop contract (`userId`, `selectedIds`, `onChange`) is identical in both branch versions and consumed identically in all six tab-integration tasks.
- **No placeholders:** all code blocks are complete; no TBD/TODO. Where develop and v2 code differ only in i18n/tokens, both full versions are written out rather than referencing "same as Task N", per the plan's own no-placeholders rule.
