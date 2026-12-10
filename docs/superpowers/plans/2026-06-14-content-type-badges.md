# Content-Type Badges on Posts — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the post's content type(s) as small tags/badges on each post in the Posts tab (both the list and the card view), reading from the existing `posts.content_type` column.

**Architecture:** `PostsTab` already fetches the column (`select('*')`). A pure `normalizeContentTypes(value)` helper turns the column value into a clean `string[]` (robust to a real `text[]`, a Postgres array literal string, or a comma-separated string). A small reusable `ContentTypeBadges` component maps each type to a localized label + colour and renders inline in the existing badge rows of `PostCard` (list) and `PostGridCard` (cards). Unknown values degrade gracefully to a neutral badge with the raw text.

**Tech Stack:** React 18 + Vite, react-i18next, Tailwind. No test runner — the pure normalizer is covered by a node smoke test; UI verified with `npm run build` + preview.

**Assumptions (verified what we could):**
- `posts.content_type` exists (confirmed: the column select returns no "column not found" error; rows are RLS-gated so the exact type/values can't be read from here).
- Expected values follow the prior spec: `text`, `image`, `video`, `link`, `repost`. The renderer is defensive: any unexpected value still shows as a neutral badge with its raw text, so it works regardless of the exact set.
- `repost` is **excluded** from these badges because the cards already render a dedicated "Repost" badge from `post.is_repost` (avoids duplication).

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/lib/contentType.js` | Pure `normalizeContentTypes(value) -> string[]` | Create |
| `scripts/check-content-type.mjs` | Node smoke test for the normalizer | Create |
| `src/i18n/locales/en.json` | `posts.contentType.*` labels | Modify |
| `src/i18n/locales/es.json` | Same, Spanish | Modify |
| `src/components/PostsTab.jsx` | `ContentTypeBadges` component + render in `PostCard` and `PostGridCard` | Modify |

---

## Task 1: i18n labels for content types

**Files:**
- Modify: `src/i18n/locales/en.json`
- Modify: `src/i18n/locales/es.json`

- [ ] **Step 1: Add a `contentType` block inside `posts` in en.json**

In `src/i18n/locales/en.json`, inside the existing `"posts"` object, add (e.g. right after the `"noTitle"` line):

```json
    "contentType": {
      "text": "Text",
      "image": "Image",
      "video": "Video",
      "link": "Link"
    },
```

- [ ] **Step 2: Add the matching block in es.json**

In `src/i18n/locales/es.json`, inside `"posts"`:

```json
    "contentType": {
      "text": "Texto",
      "image": "Imagen",
      "video": "Vídeo",
      "link": "Enlace"
    },
```

- [ ] **Step 3: Verify JSON parses**

Run:
```bash
node -e 'require("./src/i18n/locales/en.json");require("./src/i18n/locales/es.json");console.log("JSON OK")'
```
Expected: `JSON OK`

- [ ] **Step 4: Commit**

```bash
git add src/i18n/locales/en.json src/i18n/locales/es.json
git commit -m "feat(i18n): add post content-type labels"
```

---

## Task 2: Pure `normalizeContentTypes` + test

**Files:**
- Create: `src/lib/contentType.js`
- Create: `scripts/check-content-type.mjs`

- [ ] **Step 1: Write the failing test**

Create `scripts/check-content-type.mjs`:

```js
import assert from 'node:assert/strict';
import { normalizeContentTypes } from '../src/lib/contentType.js';

// real JS array (supabase returns text[] as an array)
assert.deepEqual(normalizeContentTypes(['image', 'link']), ['image', 'link']);
// trims and drops empties
assert.deepEqual(normalizeContentTypes([' image ', '', null]), ['image']);
// Postgres array literal string
assert.deepEqual(normalizeContentTypes('{image,link}'), ['image', 'link']);
// quoted Postgres array literal
assert.deepEqual(normalizeContentTypes('{"image","video"}'), ['image', 'video']);
// plain comma string
assert.deepEqual(normalizeContentTypes('image, video'), ['image', 'video']);
// single value
assert.deepEqual(normalizeContentTypes('text'), ['text']);
// empty / null / undefined -> []
assert.deepEqual(normalizeContentTypes(''), []);
assert.deepEqual(normalizeContentTypes(null), []);
assert.deepEqual(normalizeContentTypes(undefined), []);

console.log('contentType OK');
```

- [ ] **Step 2: Run it to confirm it fails**

Run:
```bash
node scripts/check-content-type.mjs
```
Expected: failure — cannot find module `../src/lib/contentType.js`.

- [ ] **Step 3: Implement the helper**

Create `src/lib/contentType.js`:

```js
// Normalize the posts.content_type column into a clean string[].
// Robust to: a real JS array (text[]), a Postgres array literal string
// like '{image,link}' or '{"image","video"}', or a comma-separated string.
export function normalizeContentTypes(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    const s = value.trim();
    if (!s) return [];
    return s
      .replace(/^\{|\}$/g, '')
      .split(',')
      .map((v) => v.trim().replace(/^"|"$/g, ''))
      .filter(Boolean);
  }
  return [];
}
```

- [ ] **Step 4: Run the test to confirm it passes**

Run:
```bash
node scripts/check-content-type.mjs
```
Expected: `contentType OK`

- [ ] **Step 5: Commit**

```bash
git add src/lib/contentType.js scripts/check-content-type.mjs
git commit -m "feat: add normalizeContentTypes helper with tests"
```

---

## Task 3: Render content-type badges in both post views

**Files:**
- Modify: `src/components/PostsTab.jsx`

Reference points: the import block (top of file); `PostCard` badge row (`<div className="flex items-center gap-2 flex-wrap mb-2">`, with the source-type span then the `{isRepost && (...)}` block, then the author-name span); `PostGridCard` badge row (same structure, the `{isRepost && (...)}` block then the row's closing `</div>`).

- [ ] **Step 1: Import the normalizer**

In `src/components/PostsTab.jsx`, find:

```jsx
import ThemeToggle from './ThemeToggle';
```

and add after it:

```jsx
import { normalizeContentTypes } from '../lib/contentType';
```

- [ ] **Step 2: Add the `ContentTypeBadges` component**

Insert this just before the `function PostGridCard(` line (so it sits between `PostCard` and `PostGridCard`):

```jsx
// Small per-post tags for posts.content_type. `repost` is intentionally omitted
// because the cards already render a dedicated Repost badge from is_repost.
const CONTENT_TYPE_META = {
  image: { emoji: '🖼️', cls: 'bg-indigo-50 text-indigo-700' },
  video: { emoji: '🎬', cls: 'bg-pink-50 text-pink-700' },
  link:  { emoji: '🔗', cls: 'bg-blue-50 text-blue-700' },
  text:  { emoji: '📝', cls: 'bg-gray-100 text-gray-600' },
};

function ContentTypeBadges({ value }) {
  const { t } = useTranslation();
  const types = normalizeContentTypes(value).filter((ct) => ct !== 'repost');
  if (types.length === 0) return null;
  return types.map((ct) => {
    const meta = CONTENT_TYPE_META[ct] || { emoji: '', cls: 'bg-gray-100 text-gray-600' };
    return (
      <span key={ct} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${meta.cls}`}>
        {meta.emoji && <span>{meta.emoji}</span>}
        {t(`posts.contentType.${ct}`, ct)}
      </span>
    );
  });
}
```

(Returning an array of elements from a component is valid in React 18; each badge has a stable `key`. The `t(key, ct)` second arg is the fallback shown for any unknown type.)

- [ ] **Step 3: Render the badges in `PostCard`**

In `PostCard`, find the end of the repost block followed by the author span:

```jsx
            {t('posts.repost')}
          </span>
        )}

        {post.author_name && (
          <span className="text-xs text-gray-400 truncate max-w-[120px]">{post.author_name}</span>
        )}
```

Insert `<ContentTypeBadges>` between the repost block and the author span:

```jsx
            {t('posts.repost')}
          </span>
        )}

        <ContentTypeBadges value={post.content_type} />

        {post.author_name && (
          <span className="text-xs text-gray-400 truncate max-w-[120px]">{post.author_name}</span>
        )}
```

- [ ] **Step 4: Render the badges in `PostGridCard`**

In `PostGridCard`, find the repost block and the row's closing `</div>`:

```jsx
        {isRepost && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700">
            {t('posts.repost')}
          </span>
        )}
      </div>
```

Insert the badges before that closing `</div>`:

```jsx
        {isRepost && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700">
            {t('posts.repost')}
          </span>
        )}
        <ContentTypeBadges value={post.content_type} />
      </div>
```

- [ ] **Step 5: Verify build + both smoke tests**

Run:
```bash
npm run build && node scripts/check-content-type.mjs && node scripts/check-activity-series.mjs
```
Expected: build succeeds, `contentType OK`, `activitySeries OK`.

- [ ] **Step 6: Verify in the running preview**

Reuse/start the dev server; `preview_console_logs` level `error` → expect none. If login is available, open Posts and confirm posts show their content-type tags (e.g. 🖼️ Image, 🔗 Link) in both list and card views, with no duplicate "Repost" tag. If login is unavailable, state that and rely on the green build + passing smoke tests.

- [ ] **Step 7: Commit**

```bash
git add src/components/PostsTab.jsx
git commit -m "feat: show content-type badges on posts (list and card views)"
```

---

## Task 4: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Build + both smoke tests + i18n sanity**

Run:
```bash
npm run build \
  && node scripts/check-content-type.mjs \
  && node -e 'const en=require("./src/i18n/locales/en.json"),es=require("./src/i18n/locales/es.json");for(const k of ["posts.contentType.text","posts.contentType.image","posts.contentType.video","posts.contentType.link"]){const g=(o)=>k.split(".").reduce((a,p)=>a&&a[p],o);if(g(en)===undefined||g(es)===undefined)throw new Error("missing "+k)}console.log("i18n keys OK")'
```
Expected: build succeeds, `contentType OK`, `i18n keys OK`.

- [ ] **Step 2: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- Show content types per post → Task 3 renders `ContentTypeBadges` in both `PostCard` and `PostGridCard`, reading `post.content_type` (already fetched via `select('*')`).
- "diferentes content_type" (plural) → the normalizer returns an array and the component renders one badge per type.

**2. Placeholder scan** — all code provided in full; verification has exact commands + expected output; the normalizer is TDD'd.

**3. Type/name consistency**
- `normalizeContentTypes(value)` — same name in the test (Task 2 Step 1), the impl (Step 3), the PostsTab import (Task 3 Step 1), and `ContentTypeBadges` (Step 2).
- `ContentTypeBadges({ value })` — called as `<ContentTypeBadges value={post.content_type} />` in both cards.
- i18n keys `posts.contentType.{text,image,video,link}` created in Task 1 match `t(\`posts.contentType.${ct}\`, ct)`; the `, ct` fallback covers any value not in the map.

**Known scope limits (YAGNI):**
- `repost` is filtered out of these badges (the existing `is_repost` badge already covers it). If the backend never emits `repost` in `content_type`, this filter is simply a no-op.
- Scoped to the Posts tab (both views), per the request ("por cada post"). The dashboard's Featured Posts list is not touched.
- Exact value set / column type couldn't be read (RLS); the defensive normalizer + raw-text fallback make the feature correct regardless. If the real values differ from text/image/video/link, only `CONTENT_TYPE_META` (colours/emoji) and the i18n labels need extending — the rendering already works.
