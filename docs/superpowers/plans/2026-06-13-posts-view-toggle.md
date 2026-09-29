# Posts List/Card View Toggle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the Posts tab switch between two layouts for the post listing — the existing full-width list and a new multi-column card grid — toggled by two icon buttons placed next to the existing Refresh button.

**Architecture:** Add a `viewMode` state ('list' | 'cards') to `PostsTab`, persisted in `localStorage`. A small segmented icon toggle in the `PageHeader` actions sets it. The render block switches between the current `PostCard` list and a new `PostGridCard` grid. A new `PostGridCard` component lives in `PostsTab.jsx` next to `PostCard` and reuses the existing `ReactionsBar`.

**Tech Stack:** React 18 + Vite, react-i18next, Tailwind. No test runner — pure UI, verified with `npm run build` + the preview server.

**Scope note:** Per the request, this delivers the *functionality* (toggle + a working card grid). The card layout is intentionally a clean, minimal functional design — the exact visual from the (not-yet-received) reference image is a later refinement, out of scope here.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/components/PostsTab.jsx` | `viewMode` state + localStorage, the toggle control, the new `PostGridCard`, and the list/grid render switch | Modify |
| `src/i18n/locales/en.json` | Toggle aria-label/title strings | Modify |
| `src/i18n/locales/es.json` | Same, Spanish | Modify |

---

## Task 1: i18n strings for the view toggle

**Files:**
- Modify: `src/i18n/locales/en.json`
- Modify: `src/i18n/locales/es.json`

- [ ] **Step 1: Add two keys inside the `posts` block of en.json**

In `src/i18n/locales/en.json`, inside the existing `"posts"` object, add after `"refresh": "Refresh",`:

```json
    "viewList": "List view",
    "viewCards": "Card view",
```

- [ ] **Step 2: Add the matching keys to es.json**

In `src/i18n/locales/es.json`, inside `"posts"`, after `"refresh": "Actualizar",`:

```json
    "viewList": "Vista lista",
    "viewCards": "Vista tarjetas",
```

- [ ] **Step 3: Verify both JSON files parse**

Run:
```bash
node -e 'require("./src/i18n/locales/en.json");require("./src/i18n/locales/es.json");console.log("JSON OK")'
```
Expected output: `JSON OK`

- [ ] **Step 4: Commit**

```bash
git add src/i18n/locales/en.json src/i18n/locales/es.json
git commit -m "feat(i18n): add posts view-toggle labels"
```

---

## Task 2: Add the view toggle + card grid to PostsTab

**Files:**
- Modify: `src/components/PostsTab.jsx`

Reference points in the current file:
- State declarations in `PostsTab` start near `const [posts, setPosts] = useState([]);` (~line 415).
- `ReactionsBar` component and `REACTION_EMOJIS` const are already defined in this file (used by `PostCard`).
- `PostCard` component is defined around line 288.
- The `PageHeader` actions with the Refresh button are at lines 558-567.
- The render switch (loading / empty / list) is at lines 601-614.

- [ ] **Step 1: Add the `PostGridCard` component**

Insert this component immediately AFTER the existing `PostCard` function (i.e. right before the `const REACTION_EMOJIS = {` line). It reuses `ReactionsBar` defined below it in the same module (function declarations hoist, so order is fine):

```jsx
// Compact card used by the grid ("cards") view.
function PostGridCard({ post, formatDate }) {
  const { t } = useTranslation();
  const isRepost = post.is_repost;

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-3 hover:border-gray-300 transition-colors flex flex-col h-full">
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
          post.source_type === 'person' ? 'bg-purple-50 text-purple-700' : 'bg-gray-100 text-gray-600'
        }`}>
          {post.source_type === 'person' ? `👤 ${t('posts.sourcePerson')}` : `🏢 ${t('posts.sourceCompany')}`}
        </span>
        {isRepost && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700">
            {t('posts.repost')}
          </span>
        )}
      </div>

      {post.author_name && (
        <p className="text-xs text-gray-400 truncate mb-1">{post.author_name}</p>
      )}

      <p className="text-sm font-medium text-gray-900 line-clamp-3 mb-1">
        {post.titulo || t('posts.noTitle')}
      </p>

      {post.url && (
        <a href={post.url} target="_blank" rel="noopener noreferrer"
          className="text-xs text-gray-400 hover:text-blue-600 truncate block transition-colors">
          {post.url}
        </a>
      )}

      <div className="mt-auto">
        <ReactionsBar reactions={post.reactions} likes={post.likes} comments={post.comments} shares={post.shares} />
        <p className="text-xs text-gray-400 mt-2">
          {post.fecha_post ? formatDate(post.fecha_post) : formatDate(post.created_at)}
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add `viewMode` state + a persisting setter**

In the `PostsTab` component body, find the state block that begins:

```jsx
  const [posts, setPosts]           = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading]       = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [authors, setAuthors]       = useState([]);
```

and insert the `viewMode` state right after the `authors` line:

```jsx
  const [viewMode, setViewMode]     = useState(() => {
    try { return localStorage.getItem('postsViewMode') === 'cards' ? 'cards' : 'list'; }
    catch { return 'list'; }
  });
```

Then, immediately after the existing `const loadPosts = async () => { ... };` function (search for the line `const handleApply = (df, dt, da, dl, p) => {` and insert just BEFORE it), add the persisting setter:

```jsx
  const changeView = (mode) => {
    setViewMode(mode);
    try { localStorage.setItem('postsViewMode', mode); } catch { /* ignore */ }
  };

```

- [ ] **Step 3: Add the toggle control next to Refresh**

Replace the `PageHeader` actions block (lines 561-566):

```jsx
          actions={
            <button onClick={loadPosts} className={btn.secondary}>
              <Icon.Refresh />
              <span className="hidden sm:inline">{t('posts.refresh')}</span>
            </button>
          }
```

with:

```jsx
          actions={
            <div className="flex items-center gap-2">
              <div className="flex bg-gray-100 rounded-md p-0.5 gap-0.5">
                <button onClick={() => changeView('list')} aria-label={t('posts.viewList')} title={t('posts.viewList')}
                  aria-pressed={viewMode === 'list'}
                  className={`p-1.5 rounded transition-colors ${viewMode === 'list' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
                  </svg>
                </button>
                <button onClick={() => changeView('cards')} aria-label={t('posts.viewCards')} title={t('posts.viewCards')}
                  aria-pressed={viewMode === 'cards'}
                  className={`p-1.5 rounded transition-colors ${viewMode === 'cards' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 5a1 1 0 011-1h5a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm9 0a1 1 0 011-1h5a1 1 0 011 1v5a1 1 0 01-1 1h-5a1 1 0 01-1-1V5zM4 14a1 1 0 011-1h5a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1v-5zm9 0a1 1 0 011-1h5a1 1 0 011 1v5a1 1 0 01-1 1h-5a1 1 0 01-1-1v-5z"/>
                  </svg>
                </button>
              </div>
              <button onClick={loadPosts} className={btn.secondary}>
                <Icon.Refresh />
                <span className="hidden sm:inline">{t('posts.refresh')}</span>
              </button>
            </div>
          }
```

- [ ] **Step 4: Switch the render block between list and grid**

Replace the list render branch (lines 608-613):

```jsx
        ) : (
          <div className="space-y-2">
            {visiblePosts.map(post => (
              <PostCard key={post.id} post={post} formatDate={formatDate} />
            ))}
          </div>
        )}
```

with:

```jsx
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {visiblePosts.map(post => (
              <PostGridCard key={post.id} post={post} formatDate={formatDate} />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {visiblePosts.map(post => (
              <PostCard key={post.id} post={post} formatDate={formatDate} />
            ))}
          </div>
        )}
```

- [ ] **Step 5: Verify build**

Run:
```bash
npm run build
```
Expected: build succeeds, no errors.

- [ ] **Step 6: Verify in the running preview**

Reuse/start the dev server and check:
- `preview_console_logs` level `error` → expect none.
- If login is available: open Posts, confirm two icon buttons sit left of Refresh; clicking the grid icon switches the listing to a multi-column card grid and the list icon switches back; reloading the page preserves the last choice (localStorage). If login is unavailable, state that and rely on the green build + clean console.

- [ ] **Step 7: Commit**

```bash
git add src/components/PostsTab.jsx
git commit -m "feat: add list/card view toggle to Posts listing"
```

---

## Task 3: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Build + i18n key sanity**

Run:
```bash
npm run build \
  && node -e 'const en=require("./src/i18n/locales/en.json"),es=require("./src/i18n/locales/es.json");for(const k of ["posts.viewList","posts.viewCards"]){const g=(o)=>k.split(".").reduce((a,p)=>a&&a[p],o);if(g(en)===undefined||g(es)===undefined)throw new Error("missing "+k)}console.log("i18n keys OK")'
```
Expected: build succeeds and prints `i18n keys OK`.

- [ ] **Step 2: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- Two view types for the posts listing → Task 2 step 4 (list branch keeps current `PostCard`; new `cards` branch renders `PostGridCard` grid).
- List view unchanged → Task 2 step 4 keeps the existing `space-y-2` + `PostCard` branch verbatim.
- Card-type view (functionality only) → Task 2 step 1 (`PostGridCard`) + step 4 grid.
- Toggle icons next to the existing Refresh button → Task 2 step 3 (segmented icon group placed before Refresh, inside the same `actions`).

**2. Placeholder scan** — every code step has full code; verification steps have exact commands + expected output. No TBD.

**3. Type/name consistency**
- `viewMode` ('list'|'cards') is set by `changeView` (Task 2 step 2) and read in both the toggle (step 3) and the render switch (step 4).
- `PostGridCard({ post, formatDate })` defined in step 1 with the same props `PostCard` already receives, and called with those exact props in step 4.
- `ReactionsBar` referenced in `PostGridCard` is the existing component in the same file (hoisted function declaration).
- i18n keys `posts.viewList` / `posts.viewCards` created in Task 1 match the `t(...)` calls in Task 2 step 3.

**Known scope limits (YAGNI):**
- The card layout is a minimal functional design (source/repost badge, author, title, url, reactions, date); the reference image's exact styling is a deliberate later refinement.
- `viewMode` persists per browser via `localStorage` (key `postsViewMode`); no cross-device/account sync.
- The toggle affects only the current page of results; pagination, filters, and search all continue to work identically in both views (they operate on `visiblePosts`, which both branches map over).
