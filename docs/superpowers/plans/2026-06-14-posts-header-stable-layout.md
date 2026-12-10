# Posts: Stable Header When Toggling Filters — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Opening/closing the Posts filter panel must not move the Refresh / view-toggle / filter buttons. Achieve this by lifting the `PageHeader` out to full width above the content row, leaving the search box + filter chips + posts listing as a single left column beside the filter panel.

**Architecture:** Pure JSX restructure of `PostsTab`'s `return`. Today the `PageHeader` sits *inside* the `flex-1` content column, so it resizes (and its right-aligned buttons shift) whenever the filter `<aside>` toggles width. Move `PageHeader` to be a full-width sibling above a `flex md:flex-row` row that contains `[aside filters]` + `[content column: search + chips + list + pagination]`. No state, props, or logic change.

**Tech Stack:** React 18 + Vite, Tailwind. No test runner — layout-only change, verified with `npm run build` + the preview server.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/components/PostsTab.jsx` | Restructure the `return` so the header is full-width above the filters+content row | Modify |

No other files change.

---

## Task 1: Lift PageHeader out of the content column

**Files:**
- Modify: `src/components/PostsTab.jsx`

The current `return` (starting at `return (` near line 595) has this shape:

```
<div className="flex flex-col md:flex-row gap-5">   ← outer ROW
  <aside ...>…filters…</aside>
  <div className="flex-1 min-w-0 space-y-3">        ← content column
    <PageHeader …/>                                 ← buttons live here (they shift)
    <search box>
    {chips}
    {list/grid/empty}
    {pagination}
  </div>
</div>
```

The target shape:

```
<div className="space-y-3">                          ← NEW full-width wrapper
  <PageHeader …/>                                     ← full width; buttons never move
  <div className="flex flex-col md:flex-row gap-5">   ← ROW
    <aside ...>…filters…</aside>                      ← DOM-first (mobile top), md:order-last (desktop right)
    <div className="flex-1 min-w-0 space-y-3">        ← content column: search + chips + list
      <search box>
      {chips}
      {list/grid/empty}
      {pagination}
    </div>
  </div>
</div>
```

Mobile behaviour is preserved: the `<aside>` stays DOM-first so its mobile filter dropdown still renders above the listing; `md:order-last` keeps it on the right on desktop.

- [ ] **Step 1: Replace the entire `return ( … );` block**

Replace the whole current return block — from the line `  return (` through its matching `  );` (the last lines before the component's closing `}`) — with this exact JSX:

```jsx
  return (
    <div className="space-y-3">

      <PageHeader
        title={t('posts.title')}
        meta={!loading ? `${totalCount} posts${hasActiveFilters ? ` · ${t('posts.activeFilters')}` : ''}` : null}
        actions={
          <div className="flex items-center gap-2">
            <button onClick={toggleFilters} aria-pressed={filtersOpen} title={t('posts.filters')}
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-sm font-medium transition-colors ${
                filtersOpen ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}>
              <Icon.Filter />
              <span className="hidden lg:inline">{t('posts.filters')}</span>
            </button>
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
      />

      <div className="flex flex-col md:flex-row gap-5">

        <aside className={`${filtersOpen ? 'md:w-60' : 'md:w-0'} md:shrink-0 md:order-last`}>
          <div className="md:hidden">
            <button onClick={() => setShowFilters(!showFilters)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md border text-sm font-medium transition-colors ${
                hasActiveFilters ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}>
              <span className="flex items-center gap-1.5">
                <Icon.Filter />
                {t('posts.filters')}{hasActiveFilters ? ` (${t('posts.activeFilters')})` : ''}
              </span>
              <Icon.ChevronDown />
            </button>
            {showFilters && (
              <div className="bg-white rounded-lg border border-gray-200 p-4 mt-2 flex flex-col" style={{ maxHeight: '70vh' }}>
                <FilterPanel {...filterPanelProps} />
              </div>
            )}
          </div>
          {filtersOpen && (
            <div className="hidden md:flex flex-col bg-white rounded-lg border border-gray-200 p-4 sticky top-4"
              style={{ maxHeight: 'calc(100vh - 6rem)' }}>
              <FilterPanel {...filterPanelProps} />
            </div>
          )}
        </aside>

        <div className="flex-1 min-w-0 space-y-3">

          <div className="relative">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="8"/><path strokeLinecap="round" d="m21 21-4.35-4.35"/>
            </svg>
            <input type="text" placeholder={t('posts.search')} value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-md text-sm placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors" />
          </div>

          {(selectedAuthors.length > 0 || dateFrom || dateTo || period) && (
            <div className="flex flex-wrap gap-1.5">
              {selectedAuthors.map(a => (
                <span key={a} className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-100 text-gray-700 rounded-md text-xs font-medium">
                  {a}
                  <button onClick={() => removeAuthor(a)} className="text-gray-400 hover:text-gray-700"><Icon.X /></button>
                </span>
              ))}
              {period && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-100 text-gray-700 rounded-md text-xs font-medium">
                  {t(`period.${period}`)}
                  <button onClick={() => setPeriod(null)} className="text-gray-400 hover:text-gray-700"><Icon.X /></button>
                </span>
              )}
              {(dateFrom || dateTo) && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-100 text-gray-700 rounded-md text-xs font-medium">
                  {dateFrom || '…'} → {dateTo || '…'}
                  <button onClick={() => { setDateFrom(''); setDateTo(''); }} className="text-gray-400 hover:text-gray-700"><Icon.X /></button>
                </span>
              )}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-16"><Spinner /></div>
          ) : visiblePosts.length === 0 ? (
            <EmptyState
              message={t('posts.noResults')}
              action={hasActiveFilters ? { label: t('common.clearFilters'), onClick: clearFilters } : null}
            />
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

          {!loading && totalPages > 1 && (
            <div className="pt-1">
              <Pagination page={page} totalPages={totalPages} onPage={setPage} />
              <p className="text-xs text-gray-400 text-center mt-2">
                {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalCount)} / {totalCount}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
```

Note: this is the same content as before — the ONLY structural change is that `<PageHeader>` now sits above a new `flex md:flex-row` row, and the search/chips/list/pagination are wrapped in the `flex-1` content column inside that row. No handler, prop, state, or string changed.

- [ ] **Step 2: Verify the build compiles**

Run:
```bash
npm run build
```
Expected: build succeeds, no errors.

- [ ] **Step 3: Verify in the running preview**

Reuse/start the dev server and check:
- `preview_console_logs` level `error` → expect none.
- If login is available: open Posts, toggle the desktop "Filtros" button a few times and confirm the Refresh / view-toggle / filter buttons stay perfectly still (only the left column with the search box + listing resizes); confirm the filter panel is still on the right and the mobile filter dropdown still appears above the listing at narrow widths. If login is unavailable, state that and rely on the green build + clean console.

- [ ] **Step 4: Commit**

```bash
git add src/components/PostsTab.jsx
git commit -m "fix: keep Posts header buttons fixed when toggling the filter panel"
```

---

## Task 2: Push

**Files:** none (verification only)

- [ ] **Step 1: Final build**

Run:
```bash
npm run build
```
Expected: build succeeds.

- [ ] **Step 2: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- Header buttons must not move when filters toggle → Step 1 moves `<PageHeader>` to a full-width wrapper (`space-y-3`) above the `flex md:flex-row` row, so its width is independent of the filter `<aside>`.
- Search box + posts listing in a column → Step 1 keeps search + chips + list + pagination together in the `flex-1 min-w-0` content column inside the row, beside the filters.

**2. Placeholder scan** — the full replacement JSX is provided with no omissions; verification has exact commands + expected output.

**3. Behaviour/consistency check**
- Every handler/prop/string is identical to the current file (`toggleFilters`, `changeView`, `loadPosts`, `filtersOpen`, `viewMode`, `filterPanelProps`, etc.) — only nesting changed.
- `<aside>` remains DOM-first within the row with `md:order-last`, preserving: mobile filter dropdown above the listing, desktop filter panel on the right, and the `md:w-60`/`md:w-0` collapse behaviour.
- The filter toggle, view toggle, and refresh button markup is unchanged inside `actions`.

**Known scope limits (YAGNI):**
- The search box lives in the content column, so it still resizes with that column when filters toggle — this is intended (only the header buttons must stay fixed), and matches "search box in the column with the posts listing".
- `sticky top-4` on the desktop filter panel is unchanged; with the header now above the row it remains usable (sticky is viewport-relative).
