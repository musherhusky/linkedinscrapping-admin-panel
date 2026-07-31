# Badge de origen "Término de búsqueda" en posts — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the new `source_type = 'term'` post origin (with its `search_term` value) in the existing Company/Person origin badge, on both `develop` and `v2`, then ship `develop`'s version to `main`/production via merge.

**Architecture:** The backend already writes `posts.source_type = 'term'` and `posts.search_term` in production; both branches already `select('*')` on `posts`, so no query changes are needed anywhere. Each branch's existing binary ternary (`person` vs. everything else = `company`) becomes a 3-way branch that adds a `term` case, following each branch's own established conventions — `develop` stays plain Tailwind/hardcoded Spanish (like its sibling `EmpresasTab.jsx`), `v2` stays i18next + CSS design tokens (like its sibling `EmpresasTab.jsx`). No code is ported between branches; each is implemented natively.

**Tech Stack:** React 18 + Vite, Supabase. `v2` additionally uses `react-i18next` and CSS custom-property design tokens.

## Global Constraints

- Only the origin badge changes. No new filter control is added — the user explicitly decided not to add one, since none exists today.
- No TypeScript exists in this repo — no type files to update anywhere.
- `company`/`person` badge behavior and appearance must not change in either branch.
- No automated test framework exists — verification is a build check plus manual inspection with a real `source_type = 'term'` post (already present in production data per the backend team).
- Each task ends in its own commit.

---

## Task 1: `develop` — add the `term` badge case

**Files:**
- Modify: `src/components/PostsTab.jsx`

**Interfaces:** none (self-contained JSX change; reads existing `post.source_type` / `post.search_term` fields already present in the `select('*')` query result).

- [ ] **Step 1: Replace the binary ternary with a 3-way branch**

Find (this exact block appears once in `develop`'s `src/components/PostsTab.jsx`, inside the post-card render, right after the `{/* Fuente: empresa o persona */}` comment):

```jsx
        {/* Fuente: empresa o persona */}
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
          post.source_type === 'person' ? 'bg-purple-50 text-purple-700' : 'bg-gray-100 text-gray-600'
        }`}>
          {post.source_type === 'person' ? '👤 Persona' : '🏢 Empresa'}
        </span>
```

Replace with:

```jsx
        {/* Fuente: empresa, persona o término de búsqueda */}
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
          post.source_type === 'person' ? 'bg-purple-50 text-purple-700' :
          post.source_type === 'term' ? 'bg-teal-50 text-teal-700' :
          'bg-gray-100 text-gray-600'
        }`}>
          {post.source_type === 'person' ? '👤 Persona' :
           post.source_type === 'term' ? `🔍 Término: ${post.search_term}` :
           '🏢 Empresa'}
        </span>
```

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors (this repo has no unit test suite; a clean build is the verification bar for a JSX-only change).

- [ ] **Step 3: Commit**

```bash
git add src/components/PostsTab.jsx
git commit -m "feat(posts): show search-term origin badge"
```

---

## Task 2: Merge `develop` into `main`

**Files:** none (git operation only)

**Interfaces:** none.

- [ ] **Step 1: Switch to `main` and merge**

```bash
git checkout main
git merge develop --no-edit
```

Expected: clean merge, no conflicts. `main` currently differs from `develop` only by one commit (`fix(posts): calendario de filtro empieza la semana en lunes`) that touches the calendar-grid code earlier in the same file (around the `getDay()`/weekday-label lines), not the badge block touched by Task 1 — these regions don't overlap.

- [ ] **Step 2: Verify the build**

Run: `npm run build`
Expected: build succeeds with no errors.

- [ ] **Step 3: Push**

```bash
git push origin main
```

This deploys to production via Vercel. No DB migration is needed for this change — `source_type = 'term'` and `search_term` are already live in the backend.

---

## Task 3: `v2` — add the `term` badge case (both views) + design token + i18n

**Files:**
- Modify: `src/index.css`
- Modify: `src/i18n/locales/es.json`
- Modify: `src/i18n/locales/en.json`
- Modify: `src/components/PostsTab.jsx`

**Interfaces:** none (self-contained; reads existing `post.source_type` / `post.search_term` already present in the `select('*')` query result via `useTranslation()`'s `t()`).

- [ ] **Step 1: Add the `--tag-termino` design token**

In `src/index.css`, find:

```css
  /* semantic type badges + reactions (used by later screens) */
  --tag-empresa: #1A4D8F;
  --tag-persona: #8B5CF6;
  --tag-viral: #F97316;
```

Replace with:

```css
  /* semantic type badges + reactions (used by later screens) */
  --tag-empresa: #1A4D8F;
  --tag-persona: #8B5CF6;
  --tag-termino: #0D9488;
  --tag-viral: #F97316;
```

- [ ] **Step 2: Add the i18n key to `src/i18n/locales/es.json`**

At line 127, find:

```json
    "sourceCompany": "Empresa",
```

Replace with:

```json
    "sourceCompany": "Empresa",
    "sourceTerm": "Término: {{term}}",
```

- [ ] **Step 3: Add the mirrored i18n key to `src/i18n/locales/en.json`**

At line 127, find:

```json
    "sourceCompany": "Company",
```

Replace with:

```json
    "sourceCompany": "Company",
    "sourceTerm": "Term: {{term}}",
```

- [ ] **Step 4: Update the `PostCard` badge (list view)**

In `src/components/PostsTab.jsx`, find (inside `function PostCard`):

```jsx
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
          post.source_type === 'person' ? 'bg-[color-mix(in_srgb,var(--tag-persona)_14%,transparent)] text-[var(--tag-persona)]' : 'bg-panel2 text-ink2'
        }`}>
          {post.source_type === 'person' ? `👤 ${t('posts.sourcePerson')}` : `🏢 ${t('posts.sourceCompany')}`}
        </span>
```

Replace with:

```jsx
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
          post.source_type === 'person' ? 'bg-[color-mix(in_srgb,var(--tag-persona)_14%,transparent)] text-[var(--tag-persona)]' :
          post.source_type === 'term' ? 'bg-[color-mix(in_srgb,var(--tag-termino)_14%,transparent)] text-[var(--tag-termino)]' :
          'bg-panel2 text-ink2'
        }`}>
          {post.source_type === 'person' ? `👤 ${t('posts.sourcePerson')}` :
           post.source_type === 'term' ? `🔍 ${t('posts.sourceTerm', { term: post.search_term })}` :
           `🏢 ${t('posts.sourceCompany')}`}
        </span>
```

- [ ] **Step 5: Update the `PostGridCard` badge (grid view)**

In `src/components/PostsTab.jsx`, find (inside `function PostGridCard`):

```jsx
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
          post.source_type === 'person' ? 'bg-[color-mix(in_srgb,var(--tag-persona)_14%,transparent)] text-[var(--tag-persona)]' : 'bg-panel2 text-ink2'
        }`}>
          {post.source_type === 'person' ? `👤 ${t('posts.sourcePerson')}` : `🏢 ${t('posts.sourceCompany')}`}
        </span>
```

Replace with:

```jsx
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
          post.source_type === 'person' ? 'bg-[color-mix(in_srgb,var(--tag-persona)_14%,transparent)] text-[var(--tag-persona)]' :
          post.source_type === 'term' ? 'bg-[color-mix(in_srgb,var(--tag-termino)_14%,transparent)] text-[var(--tag-termino)]' :
          'bg-panel2 text-ink2'
        }`}>
          {post.source_type === 'person' ? `👤 ${t('posts.sourcePerson')}` :
           post.source_type === 'term' ? `🔍 ${t('posts.sourceTerm', { term: post.search_term })}` :
           `🏢 ${t('posts.sourceCompany')}`}
        </span>
```

- [ ] **Step 6: Verify**

Run: `npm run build`
Expected: build succeeds with no errors.

Run: `node -e "JSON.parse(require('fs').readFileSync('src/i18n/locales/es.json'))" && node -e "JSON.parse(require('fs').readFileSync('src/i18n/locales/en.json'))"`
Expected: no output (both files parse as valid JSON).

- [ ] **Step 7: Commit**

```bash
git add src/index.css src/i18n/locales/es.json src/i18n/locales/en.json src/components/PostsTab.jsx
git commit -m "feat(posts): show search-term origin badge (i18n, tokens)"
```

---

## Self-Review Notes

- **Spec coverage:** Task 1 covers develop's badge change; Task 2 covers the merge/deploy to production; Task 3 covers v2's badge change (both views) + token + i18n. All three spec sections ("Diseño en v2", "Diseño en develop", "Ramas") have a task.
- **Type consistency:** `post.search_term` is read identically (no transformation) in both branches, matching the spec's statement that the column is already populated by the backend. The i18n key `posts.sourceTerm` and its `{{term}}` interpolation placeholder match how `t()` is called in Task 3 Steps 4-5.
- **No placeholders:** all code blocks are complete; no TBD/TODO.
