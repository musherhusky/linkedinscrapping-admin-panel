# Pestaña "Términos" de búsqueda — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a third per-user monitoring target — keyword search terms — as a new tab, first on `develop` (the v1 line) and then ported to `v2` following v2's own UI conventions (i18next, design tokens, ConfigSection sub-nav, plan-limit awareness).

**Architecture:** New table `target_search_terms` (same shape as `target_companies`/`target_people`) with per-user RLS. On `develop`: a new top-level sidebar tab `TerminosTab.jsx`, calqued on `EmpresasTab.jsx` but simplified (single add only, no bulk import, no URL validation — just non-empty/unique term text). On `v2`: the DB migration is portable and gets cherry-picked as-is; the UI is **rewritten** (not cherry-picked) to match v2's i18next + design-token + `ConfigSection` sub-tab pattern, and the existing shared plan-limit trigger/UI is extended to count search terms too.

**Tech Stack:** React 18 + Vite, Supabase (Postgres + RLS + Auth), Tailwind. `v2` additionally uses `react-i18next` and CSS custom-property design tokens (`var(--acc)`, `bg-panel`, `text-ink`, etc.).

## Global Constraints

- Every DB migration file must include a header comment stating it's meant to be run via the Supabase SQL Editor (or `supabase db push`), matching the style of `supabase/migrations/20260611_enforce_url_limit.sql`.
- RLS policy: `select`/`insert`/`update`/`delete` all gated on `auth.uid() = user_id`, exactly matching `target_companies`/`target_people`.
- No automated test framework exists in this repo (no test runner in `package.json`, no `tests/` directory) — verification is manual, in-browser, following the exact steps given in each task. Do not introduce a new test framework as part of this plan.
- `develop` has no plan/billing system — do not add `plan`-related code there.
- `v2` UI text must go through `react-i18next` (`t('namespace.key')`) — no hardcoded Spanish/English strings in JSX.
- Each task ends in its own commit (frequent commits, no bundling unrelated tasks).

---

## Task 1: Migration — create `target_search_terms` (develop)

**Files:**
- Create: `supabase/migrations/20260730_create_target_search_terms.sql`

**Interfaces:**
- Produces: table `target_search_terms(id uuid, user_id uuid, term text, active boolean, created_at timestamptz)`, unique on `(user_id, term)`, RLS enabled. `TerminosTab.jsx` (Task 2) reads/writes this table.

- [ ] **Step 1: Write the migration file**

```sql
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
```

- [ ] **Step 2: Run the migration against the Supabase project**

Open the Supabase project's SQL Editor and paste/run the SQL from Step 1.

- [ ] **Step 3: Verify the table and RLS exist**

Run in the SQL Editor:

```sql
SELECT table_name FROM information_schema.tables WHERE table_name = 'target_search_terms';
SELECT policyname FROM pg_policies WHERE tablename = 'target_search_terms' ORDER BY policyname;
```

Expected: first query returns one row (`target_search_terms`); second returns 4 rows (`delete_own_search_terms`, `insert_own_search_terms`, `select_own_search_terms`, `update_own_search_terms`).

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260730_create_target_search_terms.sql
git commit -m "feat(db): create target_search_terms table with per-user RLS"
```

---

## Task 2: `TerminosTab.jsx` component (develop)

**Files:**
- Create: `src/components/TerminosTab.jsx`

**Interfaces:**
- Consumes: `supabase` client from `../supabaseClient`; shared UI primitives `btn`, `input`, `Spinner`, `PageHeader` from `./ui.jsx` (all already exported, verified in `ui.jsx`).
- Produces: `export default function TerminosTab({ userId })` — same prop contract as `EmpresasTab`/`PersonasTab`, consumed by `Dashboard.jsx` in Task 3.

- [ ] **Step 1: Write the component**

```jsx
import { useState, useEffect } from 'react';
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';

const PAGE_SIZE = 20;

function normalizeTerm(term) {
  return term.trim().toLowerCase();
}

export default function TerminosTab({ userId }) {
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newTerm, setNewTerm] = useState('');
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    loadTerms();
  }, [userId]);

  useEffect(() => {
    setPage(0);
  }, [searchTerm]);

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

  const handleAddTerm = async (e) => {
    e.preventDefault();
    setError('');

    const trimmed = newTerm.trim();
    if (!trimmed) {
      setError('El término no puede estar vacío');
      return;
    }
    const alreadyExists = terms.some((t) => normalizeTerm(t.term) === normalizeTerm(trimmed));
    if (alreadyExists) {
      setError('Este término ya está en tu lista');
      return;
    }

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

  const handleDeleteTerm = async (id) => {
    if (!confirm('¿Eliminar este término?')) return;
    try {
      const { error } = await supabase.from('target_search_terms').delete().eq('id', id);
      if (error) throw error;
      loadTerms();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleActive = async (id, currentActive) => {
    try {
      const { error } = await supabase
        .from('target_search_terms')
        .update({ active: !currentActive })
        .eq('id', id);
      if (error) throw error;
      loadTerms();
    } catch (err) {
      setError(err.message);
    }
  };

  const filteredTerms = terms.filter((t) =>
    t.term.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredTerms.length / PAGE_SIZE);
  const pagedTerms = filteredTerms.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16"><Spinner /></div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Términos"
        meta={`${terms.length} término${terms.length !== 1 ? 's' : ''} · ${terms.filter(t => t.active).length} activo${terms.filter(t => t.active).length !== 1 ? 's' : ''}`}
        actions={
          <button onClick={() => { setShowForm(!showForm); setError(''); }} className={btn.primary}>
            {showForm ? 'Cancelar' : '+ Agregar'}
          </button>
        }
      />

      {error && (
        <div className="px-3 py-2.5 rounded-md bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      {showForm && (
        <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-4">
          <form onSubmit={handleAddTerm} className="space-y-4">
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
        </div>
      )}

      {terms.length > 0 && (
        <input
          type="text"
          placeholder="Buscar término..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={input}
        />
      )}

      {filteredTerms.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-gray-200 text-center">
          <p className="text-gray-500">
            {terms.length === 0 ? 'No tienes términos agregados aún' : 'No hay resultados para tu búsqueda'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3">
            {pagedTerms.map((term) => (
              <div key={term.id} className="bg-white p-4 rounded-xl border border-gray-200 overflow-hidden flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-800 truncate">{term.term}</h3>
                  <p className="text-xs text-gray-400 mt-1">
                    {term.active ? '● Activo' : '○ Inactivo'}
                  </p>
                </div>
                <div className="flex gap-2 w-full sm:w-auto sm:shrink-0">
                  <button
                    onClick={() => handleToggleActive(term.id, term.active)}
                    className={`flex-1 sm:flex-none px-3 py-1.5 rounded text-sm transition ${
                      term.active
                        ? 'bg-green-100 text-green-700 hover:bg-green-200'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {term.active ? 'Activo' : 'Inactivo'}
                  </button>
                  <button
                    onClick={() => handleDeleteTerm(term.id)}
                    className={btn.danger}
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 flex-wrap">
              <button
                onClick={() => setPage(0)}
                disabled={page === 0}
                className="px-2 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >«</button>
              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >‹ Anterior</button>
              <span className="text-sm text-gray-600 px-2">
                Página {page + 1} de {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >Siguiente ›</button>
              <button
                onClick={() => setPage(totalPages - 1)}
                disabled={page >= totalPages - 1}
                className="px-2 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >»</button>
            </div>
          )}

          <div className="text-xs text-gray-400 text-center">
            Mostrando {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filteredTerms.length)} de {filteredTerms.length} término(s)
            {searchTerm && ` (filtrado de ${terms.length})`}
          </div>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/TerminosTab.jsx
git commit -m "feat(terminos): add TerminosTab component"
```

---

## Task 3: Wire `TerminosTab` into `Dashboard.jsx` (develop)

**Files:**
- Modify: `src/components/Dashboard.jsx`

**Interfaces:**
- Consumes: `TerminosTab` from Task 2 (`export default function TerminosTab({ userId })`).

- [ ] **Step 1: Add the import**

In `src/components/Dashboard.jsx`, find:

```jsx
import EmpresasTab from './EmpresasTab';
import PersonasTab from './PersonasTab';
import ConfigTab from './ConfigTab';
```

Replace with:

```jsx
import EmpresasTab from './EmpresasTab';
import PersonasTab from './PersonasTab';
import TerminosTab from './TerminosTab';
import ConfigTab from './ConfigTab';
```

- [ ] **Step 2: Add the nav entry between Personas and Estadísticas**

Find the `personas` entry in `mainTabs` (immediately followed by the `stats` entry):

```jsx
  { id: 'personas', label: 'Personas',       icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-5.916-3.51M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a4 4 0 015.916-3.51M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
    </svg>
  )},
  { id: 'stats',    label: 'Estadísticas',   icon: (
```

Replace with:

```jsx
  { id: 'personas', label: 'Personas',       icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-5.916-3.51M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a4 4 0 015.916-3.51M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
    </svg>
  )},
  { id: 'terminos', label: 'Términos',       icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.35-5.65a7 7 0 11-14 0 7 7 0 0114 0z"/>
    </svg>
  )},
  { id: 'stats',    label: 'Estadísticas',   icon: (
```

- [ ] **Step 3: Add the render line**

Find:

```jsx
          {activeTab === 'posts'    && <PostsTab    userId={session.user.id} />}
          {activeTab === 'empresas' && <EmpresasTab userId={session.user.id} />}
          {activeTab === 'personas' && <PersonasTab userId={session.user.id} />}
          {activeTab === 'config'   && <ConfigTab   userId={session.user.id} />}
```

Replace with:

```jsx
          {activeTab === 'posts'    && <PostsTab    userId={session.user.id} />}
          {activeTab === 'empresas' && <EmpresasTab userId={session.user.id} />}
          {activeTab === 'personas' && <PersonasTab userId={session.user.id} />}
          {activeTab === 'terminos' && <TerminosTab userId={session.user.id} />}
          {activeTab === 'config'   && <ConfigTab   userId={session.user.id} />}
```

- [ ] **Step 4: Commit**

```bash
git add src/components/Dashboard.jsx
git commit -m "feat(terminos): add Términos tab to sidebar nav"
```

---

## Task 4: Manual verification (develop)

**Files:** none (verification only)

- [ ] **Step 1: Start the dev server**

```bash
npm run dev
```

Expected: Vite prints a local URL (e.g. `http://localhost:5173`).

- [ ] **Step 2: Log in and open the new tab**

In the browser, log in with an existing account, click **Términos** in the sidebar (between Personas and Estadísticas). Expected: empty state "No tienes términos agregados aún".

- [ ] **Step 3: Add, dedupe-check, toggle, delete**

- Click **+ Agregar**, type `inteligencia artificial`, submit. Expected: term appears in the list, marked "● Activo".
- Click **+ Agregar** again, type `Inteligencia Artificial` (different casing), submit. Expected: error "Este término ya está en tu lista", nothing inserted.
- Click the **Activo** pill on the row. Expected: toggles to "Inactivo" and the row reflects it after reload.
- Click **Eliminar**, confirm the browser dialog. Expected: row removed, empty state returns.

- [ ] **Step 4: Verify RLS in Supabase**

In the Supabase SQL Editor (service role, bypasses RLS — for inspection only):

```sql
SELECT user_id, term, active FROM target_search_terms ORDER BY created_at DESC LIMIT 5;
```

Expected: the row(s) you created in Step 3 show your own `user_id`.

---

## Task 5: Restore the stash and port the DB migration to `v2`

**Files:**
- Create (on `v2`): `supabase/migrations/20260730_create_target_search_terms.sql` (identical content to Task 1)

- [ ] **Step 1: Switch to `v2` and restore the pre-existing stash**

```bash
git checkout v2
git stash pop
```

Expected: `public/demo/inteligencia-competitiva-qsr-9b4t2k.html` shows its prior uncommitted modification again; no conflicts (only that one file was stashed under this label — do not touch `stash@{0}`'s sibling entry, an older unrelated stash from 2026-06-04, "epitaxy: pre-switch from develop", which must stay untouched).

- [ ] **Step 2: Cherry-pick the Task 1 migration commit**

```bash
git log develop --oneline --grep="create target_search_terms"
```

Copy the resulting commit SHA, then:

```bash
git cherry-pick <sha-from-above>
```

Expected: applies cleanly (new file, no conflict) since `supabase/migrations/` exists identically on both branches.

- [ ] **Step 3: Verify the file landed**

```bash
git show --stat HEAD
```

Expected: shows `supabase/migrations/20260730_create_target_search_terms.sql` as the only file in the commit.

- [ ] **Step 4: Run the migration against the (same or v2-specific) Supabase project**

Run the SQL from the migration file in the Supabase SQL Editor, then re-run the verification queries from Task 1 Step 3.

(No separate commit step here — the cherry-picked commit already exists in history.)

---

## Task 6: v2-only migration — extend the plan-limit trigger

**Files:**
- Create: `supabase/migrations/20260730_extend_url_limit_search_terms.sql`

**Interfaces:**
- Consumes: existing function `check_user_url_limit()` and table `target_search_terms` (from Task 5).
- Produces: `target_search_terms` now participates in the same active-URL count as `target_companies`/`target_people` against `plans.max_urls`.

- [ ] **Step 1: Write the migration**

```sql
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
```

- [ ] **Step 2: Run the migration against the Supabase project**

Run the SQL from Step 1 in the Supabase SQL Editor.

- [ ] **Step 3: Verify the triggers exist**

```sql
SELECT tgname FROM pg_trigger WHERE tgrelid = 'target_search_terms'::regclass AND NOT tgisinternal;
```

Expected: 2 rows, `trg_check_url_limit_terms_ins` and `trg_check_url_limit_terms_upd`.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260730_extend_url_limit_search_terms.sql
git commit -m "feat(db): count target_search_terms against the plan URL limit"
```

---

## Task 7: v2 `TerminosTab.jsx` + i18n + `ConfigSection` wiring

**Files:**
- Create: `src/components/TerminosTab.jsx` (v2 version — different content from the `develop` version in Task 2: i18next, design tokens, plan-limit awareness)
- Modify: `src/i18n/locales/es.json`
- Modify: `src/i18n/locales/en.json`
- Modify: `src/components/ConfigSection.jsx`

**Interfaces:**
- Consumes: `useTranslation` from `react-i18next`; `btn`, `input`, `Spinner`, `PageHeader` from `./ui.jsx`; `supabase` from `../supabaseClient`.
- Produces: `export default function TerminosTab({ userId, plan })`, consumed by `ConfigSection.jsx`'s `renderPanel` switch.

- [ ] **Step 1: Add i18n keys to `src/i18n/locales/es.json`**

In the `nav` object, find:

```json
    "lists": "Listas",
```

Add immediately after it:

```json
    "lists": "Listas",
    "terms": "Términos",
```

In the `configSection` object, find:

```json
    "peopleSub": "Personas monitorizadas",
```

Add immediately after it:

```json
    "peopleSub": "Personas monitorizadas",
    "termsSub": "Términos de búsqueda",
```

Add a new top-level `terms` object (place it after the `companies` object, mirroring its shape but without bulk-import keys):

```json
  "terms": {
    "title": "Términos",
    "add": "+ Agregar",
    "cancel": "Cancelar",
    "termLabel": "Término de búsqueda",
    "addBtn": "Agregar Término",
    "searchPlaceholder": "Buscar término...",
    "noAdded": "No tienes términos agregados aún",
    "noSearch": "No hay resultados para tu búsqueda",
    "active": "Activo",
    "inactive": "Inactivo",
    "delete": "Eliminar",
    "confirmDelete": "¿Eliminar este término?",
    "alreadyExists": "Este término ya está en tu lista",
    "empty": "El término no puede estar vacío",
    "showingOf": "Mostrando {{from}}–{{to}} de {{total}} término(s)",
    "page": "Página {{page}} de {{total}}",
    "prev": "‹ Anterior",
    "next": "Siguiente ›"
  },
```

- [ ] **Step 2: Add the mirrored i18n keys to `src/i18n/locales/en.json`**

Same three edits as Step 1, English text:

`nav`: add `"terms": "Terms"` after `"lists": "Lists",`.

`configSection`: add `"termsSub": "Search terms"` after `"peopleSub": "Monitored people",`.

New `terms` object:

```json
  "terms": {
    "title": "Terms",
    "add": "+ Add",
    "cancel": "Cancel",
    "termLabel": "Search term",
    "addBtn": "Add Term",
    "searchPlaceholder": "Search term...",
    "noAdded": "You haven't added any terms yet",
    "noSearch": "No results for your search",
    "active": "Active",
    "inactive": "Inactive",
    "delete": "Delete",
    "confirmDelete": "Delete this term?",
    "alreadyExists": "This term is already in your list",
    "empty": "The term can't be empty",
    "showingOf": "Showing {{from}}–{{to}} of {{total}} term(s)",
    "page": "Page {{page}} of {{total}}",
    "prev": "‹ Previous",
    "next": "Next ›"
  },
```

- [ ] **Step 3: Write `src/components/TerminosTab.jsx`**

```jsx
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { btn, input, Spinner, PageHeader } from './ui.jsx';
import { supabase } from '../supabaseClient';

const PAGE_SIZE = 20;

function normalizeTerm(term) {
  return term.trim().toLowerCase();
}

export default function TerminosTab({ userId, plan }) {
  const { t } = useTranslation();
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newTerm, setNewTerm] = useState('');
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [totalUrlsCount, setTotalUrlsCount] = useState(0);

  const maxUrls = plan?.plans?.max_urls ?? null;
  const atLimit = maxUrls !== null && totalUrlsCount >= maxUrls;

  const friendlyError = (err) => {
    const msg = err?.message || '';
    if (msg.includes('URL_LIMIT_REACHED')) {
      const m = msg.match(/allows (\d+)/);
      return t('common.urlLimitReached', { max: m ? m[1] : (maxUrls ?? '') });
    }
    return msg;
  };

  useEffect(() => {
    loadTerms();
  }, [userId]);

  useEffect(() => {
    setPage(0);
  }, [searchTerm]);

  const loadTotalUrlsCount = async () => {
    const [{ count: companiesCount }, { count: peopleCount }, { count: termsCount }] = await Promise.all([
      supabase.from('target_companies').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      supabase.from('target_people').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      supabase.from('target_search_terms').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    ]);
    setTotalUrlsCount((companiesCount || 0) + (peopleCount || 0) + (termsCount || 0));
  };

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
      await loadTotalUrlsCount();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleAddTerm = async (e) => {
    e.preventDefault();
    setError('');

    const trimmed = newTerm.trim();
    if (!trimmed) {
      setError(t('terms.empty'));
      return;
    }
    const alreadyExists = terms.some((tRow) => normalizeTerm(tRow.term) === normalizeTerm(trimmed));
    if (alreadyExists) {
      setError(t('terms.alreadyExists'));
      return;
    }
    if (atLimit) {
      setError(t('common.urlLimitReached', { max: maxUrls }));
      return;
    }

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

  const handleDeleteTerm = async (id) => {
    if (!confirm(t('terms.confirmDelete'))) return;
    try {
      const { error } = await supabase.from('target_search_terms').delete().eq('id', id);
      if (error) throw error;
      loadTerms();
    } catch (err) {
      setError(friendlyError(err));
    }
  };

  const handleToggleActive = async (id, currentActive) => {
    try {
      const { error } = await supabase
        .from('target_search_terms')
        .update({ active: !currentActive })
        .eq('id', id);
      if (error) throw error;
      loadTerms();
    } catch (err) {
      setError(friendlyError(err));
    }
  };

  const filteredTerms = terms.filter((tRow) =>
    tRow.term.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredTerms.length / PAGE_SIZE);
  const pagedTerms = filteredTerms.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16"><Spinner /></div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('terms.title')}
        meta={`${terms.length} · ${terms.filter(tRow => tRow.active).length} ${t('terms.active').toLowerCase()}${maxUrls !== null ? ` · ${totalUrlsCount}/${maxUrls} URLs` : ''}`}
        actions={
          <button
            onClick={() => { if (!atLimit) { setShowForm(!showForm); setError(''); } }}
            disabled={atLimit && !showForm}
            className={`${btn.primary} ${atLimit && !showForm ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {showForm ? t('terms.cancel') : t('terms.add')}
          </button>
        }
      />

      {error && (
        <div className="px-3 py-2.5 rounded-md bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--bad)_30%,transparent)] text-bad text-sm">
          {error}
        </div>
      )}

      {showForm && (
        <div className="bg-panel p-6 rounded-xl border border-line space-y-4">
          <form onSubmit={handleAddTerm} className="space-y-4">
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
        </div>
      )}

      {terms.length > 0 && (
        <input
          type="text"
          placeholder={t('terms.searchPlaceholder')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={input}
        />
      )}

      {filteredTerms.length === 0 ? (
        <div className="bg-panel p-8 rounded-xl border border-line text-center">
          <p className="text-mut">
            {terms.length === 0 ? t('terms.noAdded') : t('terms.noSearch')}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3">
            {pagedTerms.map((termRow) => (
              <div key={termRow.id} className="bg-panel p-4 rounded-xl border border-line flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-ink truncate">{termRow.term}</h3>
                  <p className="text-xs text-mut mt-1">
                    {termRow.active ? `● ${t('terms.active')}` : `○ ${t('terms.inactive')}`}
                  </p>
                </div>
                <div className="flex gap-2 w-full sm:w-auto sm:shrink-0">
                  <button
                    onClick={() => handleToggleActive(termRow.id, termRow.active)}
                    className={`flex-1 sm:flex-none px-3 py-1.5 rounded text-sm transition ${
                      termRow.active
                        ? 'bg-[color-mix(in_srgb,var(--good)_18%,transparent)] text-good hover:bg-[color-mix(in_srgb,var(--good)_28%,transparent)]'
                        : 'bg-panel2 text-ink2 hover:bg-line2'
                    }`}
                  >
                    {termRow.active ? t('terms.active') : t('terms.inactive')}
                  </button>
                  <button
                    onClick={() => handleDeleteTerm(termRow.id)}
                    className={btn.danger}
                  >
                    {t('terms.delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 flex-wrap">
              <button onClick={() => setPage(0)} disabled={page === 0} className="px-2 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">«</button>
              <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="px-3 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">{t('terms.prev')}</button>
              <span className="text-sm text-ink2 px-2">{t('terms.page', { page: page + 1, total: totalPages })}</span>
              <button onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="px-3 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">{t('terms.next')}</button>
              <button onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1} className="px-2 py-1.5 rounded-lg border border-line text-sm text-ink2 disabled:opacity-40 hover:bg-panel2 transition-colors">»</button>
            </div>
          )}

          <div className="text-xs text-mut text-center">
            {t('terms.showingOf', { from: page * PAGE_SIZE + 1, to: Math.min((page + 1) * PAGE_SIZE, filteredTerms.length), total: filteredTerms.length })}
          </div>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Wire it into `ConfigSection.jsx`**

Find the imports at the top:

```jsx
import EmpresasTab from './EmpresasTab';
import PersonasTab from './PersonasTab';
import ListasTab from './ListasTab';
```

Replace with:

```jsx
import EmpresasTab from './EmpresasTab';
import PersonasTab from './PersonasTab';
import TerminosTab from './TerminosTab';
import ListasTab from './ListasTab';
```

Find the `PeopleIcon` constant and the line right after it (`const ListIcon = ...`):

```jsx
const PeopleIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-5.916-3.51M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a4 4 0 015.916-3.51M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
  </svg>
);
const ListIcon = (
```

Replace with:

```jsx
const PeopleIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-5.916-3.51M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a4 4 0 015.916-3.51M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
  </svg>
);
const TermsIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.35-5.65a7 7 0 11-14 0 7 7 0 0114 0z"/>
  </svg>
);
const ListIcon = (
```

Find the `items` array inside `ConfigSection`:

```jsx
  const items = [
    { id: 'settings', titleKey: 'nav.config',    subKey: 'configSection.settingsSub',  icon: GearIcon },
    { id: 'empresas', titleKey: 'nav.companies', subKey: 'configSection.companiesSub', icon: CompanyIcon },
    { id: 'personas', titleKey: 'nav.people',    subKey: 'configSection.peopleSub',    icon: PeopleIcon },
    { id: 'listas',   titleKey: 'nav.lists',     subKey: 'configSection.listsSub',     icon: ListIcon },
    { id: 'stats',    titleKey: 'nav.stats',     subKey: 'configSection.statsSub',     icon: StatsIcon },
    { id: 'logs',     titleKey: 'nav.logs',      subKey: 'configSection.logsSub',      icon: LogsIcon },
  ];
```

Replace with:

```jsx
  const items = [
    { id: 'settings', titleKey: 'nav.config',    subKey: 'configSection.settingsSub',  icon: GearIcon },
    { id: 'empresas', titleKey: 'nav.companies', subKey: 'configSection.companiesSub', icon: CompanyIcon },
    { id: 'personas', titleKey: 'nav.people',    subKey: 'configSection.peopleSub',    icon: PeopleIcon },
    { id: 'terminos', titleKey: 'nav.terms',     subKey: 'configSection.termsSub',     icon: TermsIcon },
    { id: 'listas',   titleKey: 'nav.lists',     subKey: 'configSection.listsSub',     icon: ListIcon },
    { id: 'stats',    titleKey: 'nav.stats',     subKey: 'configSection.statsSub',     icon: StatsIcon },
    { id: 'logs',     titleKey: 'nav.logs',      subKey: 'configSection.logsSub',      icon: LogsIcon },
  ];
```

Find the `renderPanel` switch:

```jsx
  const renderPanel = () => {
    switch (subTab) {
      case 'empresas': return <EmpresasTab userId={userId} plan={plan} />;
      case 'personas': return <PersonasTab userId={userId} plan={plan} />;
      case 'listas':   return <ListasTab   userId={userId} />;
```

Replace with:

```jsx
  const renderPanel = () => {
    switch (subTab) {
      case 'empresas': return <EmpresasTab userId={userId} plan={plan} />;
      case 'personas': return <PersonasTab userId={userId} plan={plan} />;
      case 'terminos': return <TerminosTab userId={userId} plan={plan} />;
      case 'listas':   return <ListasTab   userId={userId} />;
```

- [ ] **Step 5: Commit**

```bash
git add src/components/TerminosTab.jsx src/components/ConfigSection.jsx src/i18n/locales/es.json src/i18n/locales/en.json
git commit -m "feat(terminos): add v2 Términos sub-tab (i18n, tokens, plan limit)"
```

---

## Task 8: Keep `EmpresasTab`/`PersonasTab` plan-limit counters accurate on v2

Both `EmpresasTab.jsx` and `PersonasTab.jsx` display `totalUrlsCount/maxUrls` and gate the add button on it, but their `loadTotalUrlsCount` only summed `target_companies` + `target_people`. Since Task 6 made the DB-side limit also count `target_search_terms`, these two screens must include it too — otherwise their displayed count under-reports and their client-side `atLimit` check can let a user attempt an insert that the DB trigger then rejects with a raw error.

**Files:**
- Modify: `src/components/EmpresasTab.jsx`
- Modify: `src/components/PersonasTab.jsx`

- [ ] **Step 1: Update `EmpresasTab.jsx`**

Find (this exact block appears once in the file):

```jsx
  const loadTotalUrlsCount = async () => {
    const [{ count: companiesCount }, { count: peopleCount }] = await Promise.all([
      supabase.from('target_companies').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      supabase.from('target_people').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    ]);
    setTotalUrlsCount((companiesCount || 0) + (peopleCount || 0));
  };
```

Replace with:

```jsx
  const loadTotalUrlsCount = async () => {
    const [{ count: companiesCount }, { count: peopleCount }, { count: termsCount }] = await Promise.all([
      supabase.from('target_companies').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      supabase.from('target_people').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      supabase.from('target_search_terms').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    ]);
    setTotalUrlsCount((companiesCount || 0) + (peopleCount || 0) + (termsCount || 0));
  };
```

- [ ] **Step 2: Apply the identical edit to `PersonasTab.jsx`**

Same find/replace as Step 1 — the block is byte-for-byte identical in both files.

- [ ] **Step 3: Commit**

```bash
git add src/components/EmpresasTab.jsx src/components/PersonasTab.jsx
git commit -m "fix(plan-limit): include target_search_terms in Empresas/Personas URL counters"
```

---

## Task 9: Manual verification (v2)

**Files:** none (verification only)

- [ ] **Step 1: Start the dev server**

```bash
npm run dev
```

- [ ] **Step 2: Open Configuración → Términos**

Log in, click **Configuración** in the sidebar, then **Términos** in the sub-nav (between Personas and Listas). Expected: empty state, styled with the same tokens as Empresas/Personas (not the plain gray from `develop`).

- [ ] **Step 3: Add, dedupe-check, toggle, delete — same as Task 4 Step 3**

Repeat the same four checks (add, duplicate rejected, toggle, delete) and confirm the meta line shows `N/max_urls URLs` if the account has a plan with a numeric limit.

- [ ] **Step 4: Verify the shared plan limit**

On a test account with a low `max_urls` (or temporarily lower it for the test account's plan row in `plans`), add companies/people/terms until at the limit, then attempt one more insert on Términos. Expected: blocked client-side (button disabled, tooltip) — if you bypass the UI (e.g. via direct `supabase.from('target_search_terms').insert(...)` in the browser console), expect the DB to reject with `URL_LIMIT_REACHED`.

- [ ] **Step 5: Verify Empresas/Personas counters include terms**

With at least one active term saved, open **Empresas** and **Personas** and check their meta line's `X/max_urls` — `X` must include the term(s) just added (i.e., match the sum across all three tables), confirming Task 8's fix took effect.
