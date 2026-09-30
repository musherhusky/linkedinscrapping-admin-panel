# Asistente IA — Fase 1 (Chat + Insights lazy) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the static `AiAssistant.jsx` demo with a real chat assistant (tool-calling over the user's own Supabase data via OpenRouter) plus a lazy, cached daily "Insights" page — the first backend this repo has ever had.

**Architecture:** Vercel serverless functions under `/api` are a thin adapter layer over testable pure logic in `api/_lib/`: `dataTools.js` (6 predefined read-only queries) + `scopedQuery.js` (a whitelisted escape hatch) are the only path to Supabase; `assistantChat.js` runs the OpenRouter tool-calling loop and terminates when the model calls a special `render_blocks` tool that hands back a typed block array (text/kpi/chart/table); `insights.js` reuses the same data tools for a once-a-day cached summary. The React side gets a `MessageRenderer` that dispatches each block to a small component, reused by both the floating `AssistantWidget` and the new `InsightsTab`.

**Tech Stack:** React 18 + Vite (existing), Vercel Node.js serverless functions (new), `@supabase/supabase-js` service-role client (new server-side use), `openai` npm client pointed at OpenRouter (new), Vitest + Testing Library (new — this repo has zero test infrastructure today).

**Spec:** `docs/superpowers/specs/2026-06-15-asistente-ia-panel-design.md` (Fase 1 only; Fase 2 — cron + notifications — is out of scope and covered by `docs/superpowers/specs/2026-06-15-asistente-ia-panel-fase2-proactivo-design.md`, not touched here).

## Global Constraints

- **Target branch: `v2`.** The spec's own "Estado real del código" section left this undecided between `develop`/`main` (Spanish-only, no dark mode) and `v2` (i18n + design tokens + dark mode). This plan assumes `v2` — it's the current branch and the spec's theming/i18n assumptions only hold there.
- **No streaming in this pass.** The spec calls for SSE/`ReadableStream` streaming of `/api/assistant`. This plan deliberately ships a plain JSON response instead: the tool-calling loop (Task 12) is not streamed internally (each turn awaits a full completion so it can inspect `tool_calls`), so there is nothing granular to stream except the final text — faking token-by-token chunking of an already-complete string adds real risk for no functional benefit. Streaming can be a fast-follow; every task below is written against the non-streaming contract.
- **`getActivitySeries` source corrected.** The spec's table maps this tool to `activity_log` — that table is actually scrape-attempt logs (`attempted_at`, pass/fail), unrelated to post activity. The dashboard itself derives activity series from `posts.fecha_post` via `src/lib/activitySeries.js`. This plan's `getActivitySeries` reuses that same pure function over `posts`, matching what `DashboardTab.jsx` already does, not what the spec's table said.
- **`render_blocks` is a new mechanism not in the spec.** The spec never says *how* the model's final answer becomes a typed block array. This plan resolves that gap: the model must call a `render_blocks(blocks)` tool as its last turn; the loop treats that call (not free-form content) as the terminal state. A turn that ends with plain content and no tool call is still accepted as a fallback (wrapped in a single `text` block).
- **Widget mounts in `Dashboard.jsx`, not `App.jsx`.** The spec says "global, in App.jsx" — but in this codebase `App.jsx` only handles pre-auth routing (Login/Signup) and has no session-bearing UI shell; `Dashboard.jsx` is the actual authenticated shell (sidebar + topbar + content) that persists across tab switches. The widget goes there.
- **Naming follows existing convention, not the spec's literal names.** `InsightsPage.jsx` → `InsightsTab.jsx` (matches `DashboardTab`, `PostsTab`, `CategoriasTab`, ...) and is added to `Dashboard.jsx`'s `mainTabs`, not a separate route.
- All new Supabase tables get `user_id` + RLS `SELECT` policies only (writes happen exclusively via the service-role key from Vercel Functions, which bypasses RLS) — same posture as `supabase/migrations/20260804_create_categories.sql`.
- Every dollar/row-shaped number the assistant reports must come from `dataTools`/`runScopedQuery` (SQL/JS), never from the model's own arithmetic. **Data retrieval** is enforced structurally: the model has no other path to the user's data, since it can only ever GET numbers via a tool call. The *values it writes into its `render_blocks` call*, however, are not currently cross-validated against what those tool calls actually returned — the model authors the kpi/chart/table numbers itself when assembling the final blocks, and nothing checks them against `toolsUsed`. `render_blocks` taking fully-formed blocks (rather than letting the model restate numbers in free text) is about pinning down a typed response shape, not about validating the numbers in it. A future hardening step could add that cross-check.
- Credentials (`OPENROUTER_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) are not provisioned yet — every task through Task 19 is buildable and unit-testable without them; Task 20 is the manual end-to-end runbook that needs them.

---

## File Structure

```
api/
  assistant.js                 # Vercel handler: POST /api/assistant (thin adapter)
  insights.js                  # Vercel handler: GET  /api/insights  (thin adapter)
  _lib/
    supabaseAdmin.js           # service-role Supabase client factory
    auth.js                    # verifyRequestUser(req) -> { userId, token }
    rateLimit.js                # checkRateLimit(supabaseAdmin, userId)
    dataTools.js                # the 6 predefined tools + TOOL_DEFINITIONS + render_blocks def
    scopedQuery.js               # runScopedQuery whitelist validator
    openrouterClient.js          # OpenRouter client factory + model selection
    assistantChat.js             # tool-calling loop orchestration
    insights.js                  # getOrGenerateInsight (lazy cache)
    testUtils/fakeSupabase.js    # shared fluent Supabase mock for tests
src/
  lib/
    postMetrics.js              # totalReactions/pctChange, extracted from DashboardTab.jsx
    blocks.js                    # BLOCK_TYPES + isValidBlock (shared contract, browser + api/_lib)
  components/
    ds/
      KpiCard.jsx                # extracted from DashboardTab.jsx
    assistant/
      AssistantWidget.jsx        # floating chat button + panel
      ChatThread.jsx              # message list
      MessageRenderer.jsx         # dispatch block[] -> component
      useAssistant.js             # fetch + state hook
      blocks/
        TextBlock.jsx
        KpiBlock.jsx
        ChartBlock.jsx
        TableBlock.jsx
    InsightsTab.jsx               # new sidebar tab
supabase/migrations/
  20260929_create_assistant_tables.sql
```

Modified: `src/components/DashboardTab.jsx` (drop local `KpiCard`/`Sparkline`/`TrendBadge`/`totalReactions`/`pctChange`, drop `<AiAssistant />`), `src/components/Dashboard.jsx` (mount widget, add `insights` tab), `src/components/ds/index.js`, `src/i18n/locales/{es,en}.json`, `.env.example`, `vercel.json`, `package.json`. Deleted: `src/components/AiAssistant.jsx`.

---

### Task 1: Testing infrastructure

Nothing in this repo runs a test today. This task installs Vitest + Testing Library and proves the harness works against an existing pure function before anything new is built on top of it.

**Files:**
- Modify: `package.json`
- Create: `vitest.config.js`
- Create: `vitest.setup.js`
- Create: `src/lib/periods.test.js`

- [ ] **Step 1: Install test dependencies**

```bash
npm install -D vitest@^2.1.8 jsdom@^25.0.1 @testing-library/react@^16.0.1 @testing-library/jest-dom@^6.6.3
```

- [ ] **Step 2: Add the Vitest config**

`vitest.config.js`:
```js
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: './vitest.setup.js',
    globals: true,
  },
})
```

`vitest.setup.js`:
```js
import '@testing-library/jest-dom/vitest'
```

- [ ] **Step 3: Add the `test` script**

In `package.json`, inside `"scripts"`, add:
```json
"test": "vitest run"
```

- [ ] **Step 4: Write a smoke test against existing code**

`src/lib/periods.test.js`:
```js
import { describe, it, expect } from 'vitest'
import { periodHours, DEFAULT_PERIOD } from './periods'

describe('periodHours', () => {
  it('returns 720 hours for the 30d period', () => {
    expect(periodHours('30d')).toBe(720)
  })

  it('falls back to the default period for an unknown key', () => {
    expect(periodHours('nope')).toBe(periodHours(DEFAULT_PERIOD))
  })
})
```

- [ ] **Step 5: Run it**

Run: `npm test`
Expected: PASS — 2 tests, `src/lib/periods.test.js`.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vitest.config.js vitest.setup.js src/lib/periods.test.js
git commit -m "test: add Vitest + Testing Library harness"
```

---

### Task 2: Extract `KpiCard` into the design system

`KpiCard` (and its private helpers `TrendBadge`/`Sparkline`) live only inside `DashboardTab.jsx` today. The assistant's `KpiBlock` (Task 16) needs to reuse it, so it moves to `src/components/ds/` first, on its own, with its own test.

**Files:**
- Create: `src/components/ds/KpiCard.jsx`
- Create: `src/components/ds/KpiCard.test.jsx`
- Modify: `src/components/ds/index.js`
- Modify: `src/components/DashboardTab.jsx:1-112,802-825` (remove local `KpiCard`/`Sparkline`/`TrendBadge`, import from `./ds` instead — `Caps` is already imported from `./ds` there)

**Interfaces:**
- Produces: `KpiCard({ icon, label, value, trend, trendSuffix, subtitle, series, index })` — same props as today, default export from `src/components/ds/KpiCard.jsx`.

- [ ] **Step 1: Write the failing test**

`src/components/ds/KpiCard.test.jsx`:
```jsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import KpiCard from './KpiCard'

describe('KpiCard', () => {
  it('renders the label and value', () => {
    render(<KpiCard label="Posts" value="217" />)
    expect(screen.getByText('Posts')).toBeInTheDocument()
    expect(screen.getByText('217')).toBeInTheDocument()
  })

  it('renders a positive trend with the good-color badge', () => {
    render(<KpiCard label="Posts" value="217" trend={12} />)
    const badge = screen.getByText('+12%')
    expect(badge.closest('span')).toHaveClass('text-good')
  })

  it('renders a negative trend with the bad-color badge', () => {
    render(<KpiCard label="Posts" value="217" trend={-21} />)
    const badge = screen.getByText('21%')
    expect(badge.closest('span')).toHaveClass('text-bad')
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/components/ds/KpiCard.test.jsx`
Expected: FAIL — `Failed to resolve import "./KpiCard"`.

- [ ] **Step 3: Create `KpiCard.jsx` (moved verbatim from `DashboardTab.jsx` lines 45-112)**

`src/components/ds/KpiCard.jsx`:
```jsx
import Caps from './Caps';

function TrendBadge({ value, suffix = '%' }) {
  if (value == null) return null;
  const abs = Math.abs(value);
  if (value > 0) return (
    <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-good">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7"/></svg>
      +{abs}{suffix}
    </span>
  );
  if (value < 0) return (
    <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-bad">
      <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/></svg>
      {abs}{suffix}
    </span>
  );
  return <span className="text-[11.5px] font-medium text-mut">→ 0</span>;
}

function Sparkline({ data, color }) {
  if (!data || data.length < 2 || data.every(v => v === 0)) return null;
  const w = 100, h = 28;
  const max = Math.max(...data), min = Math.min(...data);
  const range = (max - min) || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - 1 - ((v - min) / range) * (h - 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-7 mt-3" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5}
        vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export default function KpiCard({ icon, label, value, trend, trendSuffix, subtitle, series, index = 0 }) {
  const dir = trend != null
    ? Math.sign(trend)
    : (series && series.length > 1 ? Math.sign(series[series.length - 1] - series[0]) : 0);
  const stroke = dir > 0 ? 'var(--good)' : dir < 0 ? 'var(--bad)' : 'var(--mut)';
  return (
    <div className="bg-panel border border-line rounded-tile shadow-tile px-[22px] py-5 animate-kpi-in"
      style={{ animationDelay: `${index * 50}ms` }}>
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-mut">{icon}</span>
        <Caps>{label}</Caps>
      </div>
      <p className="font-mono ct-mono text-[32px] font-semibold text-ink leading-none mb-2">{value}</p>
      <div className="flex items-center gap-2">
        <TrendBadge value={trend} suffix={trendSuffix} />
        {subtitle && <span className="text-[11px] text-mut">{subtitle}</span>}
      </div>
      <Sparkline data={series} color={stroke} />
    </div>
  );
}
```

- [ ] **Step 4: Export it from the barrel**

In `src/components/ds/index.js`, add:
```js
export { default as KpiCard } from './KpiCard';
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/components/ds/KpiCard.test.jsx`
Expected: PASS — 3 tests.

- [ ] **Step 6: Update `DashboardTab.jsx` to use the extracted component**

In `src/components/DashboardTab.jsx`:
- Delete the `TrendBadge`, `Sparkline`, and `KpiCard` function declarations (lines 45-112).
- Change the import line `import { Caps } from './ds';` to `import { Caps, KpiCard } from './ds';`.
- Leave the four `<KpiCard ... />` call sites (lines 802-825) untouched — same props, same component name, now imported instead of locally defined.

- [ ] **Step 7: Run the full test suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/components/ds/KpiCard.jsx src/components/ds/KpiCard.test.jsx src/components/ds/index.js src/components/DashboardTab.jsx
git commit -m "refactor(ui): extract KpiCard into shared ds/KpiCard"
```

---

### Task 3: Extract `postMetrics.js` (shared pure helpers)

`totalReactions`/`pctChange` are private to `DashboardTab.jsx` today. `dataTools.js` (Task 6) needs the exact same reaction-summing and delta-percent logic the dashboard uses, so the numbers never diverge between the dashboard and the assistant (spec section 2c).

**Files:**
- Create: `src/lib/postMetrics.js`
- Create: `src/lib/postMetrics.test.js`
- Modify: `src/components/DashboardTab.jsx:27-30` (remove local defs, import instead)

**Interfaces:**
- Produces: `totalReactions(post) -> number`, `pctChange(curr, prev) -> number|null`.

- [ ] **Step 1: Write the failing test**

`src/lib/postMetrics.test.js`:
```js
import { describe, it, expect } from 'vitest'
import { totalReactions, pctChange } from './postMetrics'

describe('totalReactions', () => {
  it('sums a reactions array', () => {
    expect(totalReactions({ reactions: [{ type: 'like', count: 5 }, { type: 'celebrate', count: 3 }] })).toBe(8)
  })
  it('falls back to likes when reactions is not an array', () => {
    expect(totalReactions({ reactions: null, likes: 7 })).toBe(7)
  })
})

describe('pctChange', () => {
  it('computes a rounded percent delta', () => {
    expect(pctChange(2, 1)).toBe(100)
  })
  it('returns null when there is no previous value', () => {
    expect(pctChange(5, 0)).toBeNull()
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/postMetrics.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Create `postMetrics.js` (moved verbatim from `DashboardTab.jsx` lines 27-30)**

`src/lib/postMetrics.js`:
```js
export function totalReactions(post) {
  if (Array.isArray(post.reactions)) return post.reactions.reduce((s, r) => s + (r.count || 0), 0);
  return post.likes || 0;
}

export function pctChange(curr, prev) {
  if (!prev) return null;
  return Math.round(((curr - prev) / prev) * 100);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/lib/postMetrics.test.js`
Expected: PASS — 4 tests.

- [ ] **Step 5: Update `DashboardTab.jsx`**

Delete the local `totalReactions`/`pctChange` function declarations (lines 27-30) and add:
```js
import { totalReactions, pctChange } from '../lib/postMetrics';
```
near the other `../lib/*` imports. All existing call sites (`totalReactions(p)`, `pctChange(curr, prev)`) keep working unchanged.

- [ ] **Step 6: Run the full test suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/lib/postMetrics.js src/lib/postMetrics.test.js src/components/DashboardTab.jsx
git commit -m "refactor(lib): extract totalReactions/pctChange into src/lib/postMetrics"
```

---

### Task 4: Supabase migration — assistant tables

**Files:**
- Create: `supabase/migrations/20260929_create_assistant_tables.sql`

- [ ] **Step 1: Write the migration**

`supabase/migrations/20260929_create_assistant_tables.sql`:
```sql
-- Migration: create assistant tables (insights, assistant_conversations, assistant_messages)
-- Run this in the Supabase SQL Editor, or via `supabase db push` if using the CLI.
--
-- Backs the AI Assistant (Fase 1): a lazy once-a-day insights cache and
-- persisted chat history. Same RLS pattern as categories.sql: users see only
-- their own rows. Writes only ever happen from Vercel Functions using the
-- service-role key (bypasses RLS), so there are no insert/update/delete
-- policies for the authenticated role — SELECT only.

CREATE TABLE IF NOT EXISTS insights (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date       date NOT NULL,
  blocks     jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, date)
);

ALTER TABLE insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_insights" ON insights
  FOR SELECT USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS assistant_conversations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE assistant_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_conversations" ON assistant_conversations
  FOR SELECT USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS assistant_messages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES assistant_conversations(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role            text NOT NULL CHECK (role IN ('user', 'assistant')),
  content         jsonb NOT NULL,
  model           text,
  tools_used      jsonb,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assistant_messages_conversation
  ON assistant_messages (conversation_id, created_at);

ALTER TABLE assistant_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "select_own_messages" ON assistant_messages
  FOR SELECT USING (auth.uid() = user_id);
```

- [ ] **Step 2: Run it against Supabase**

Paste the file into the Supabase SQL Editor for this project and run it (same manual workflow as every other migration in `supabase/migrations/` — there is no `supabase/config.toml` in this repo, so there is no `supabase db push` CLI flow configured).

- [ ] **Step 3: Verify**

In the Supabase Table Editor, confirm `insights`, `assistant_conversations`, and `assistant_messages` exist, each with RLS enabled and one `SELECT` policy.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260929_create_assistant_tables.sql
git commit -m "feat(db): create insights/assistant_conversations/assistant_messages tables"
```

---

### Task 5: Server env scaffolding — `supabaseAdmin`, `auth`, `.env.example`, `vercel.json`

This is the first server-side code in the repo. It also fixes the routing gotcha the spec calls out: the SPA catch-all rewrite in `vercel.json` would otherwise swallow `/api/*` requests.

**Files:**
- Create: `api/_lib/supabaseAdmin.js`
- Create: `api/_lib/auth.js`
- Create: `api/_lib/auth.test.js`
- Modify: `.env.example`
- Modify: `vercel.json`

**Interfaces:**
- Produces: `createSupabaseAdmin() -> SupabaseClient`, `verifyRequestUser(req, { supabaseAdmin? }) -> Promise<{ userId, token }>`, `UnauthorizedError`.

- [ ] **Step 1: Write the failing test**

`api/_lib/auth.test.js`:
```js
import { describe, it, expect, vi } from 'vitest'
import { verifyRequestUser, UnauthorizedError } from './auth.js'

function mockSupabaseAdmin(getUserResult) {
  return { auth: { getUser: vi.fn().mockResolvedValue(getUserResult) } }
}

describe('verifyRequestUser', () => {
  it('returns userId for a valid bearer token', async () => {
    const supabaseAdmin = mockSupabaseAdmin({ data: { user: { id: 'user-1' } }, error: null })
    const req = { headers: { authorization: 'Bearer good-token' } }
    const result = await verifyRequestUser(req, { supabaseAdmin })
    expect(result).toEqual({ userId: 'user-1', token: 'good-token' })
    expect(supabaseAdmin.auth.getUser).toHaveBeenCalledWith('good-token')
  })

  it('throws UnauthorizedError when the header is missing', async () => {
    const supabaseAdmin = mockSupabaseAdmin({ data: { user: null }, error: null })
    await expect(verifyRequestUser({ headers: {} }, { supabaseAdmin })).rejects.toThrow(UnauthorizedError)
  })

  it('throws UnauthorizedError when Supabase rejects the token', async () => {
    const supabaseAdmin = mockSupabaseAdmin({ data: { user: null }, error: new Error('invalid') })
    const req = { headers: { authorization: 'Bearer bad-token' } }
    await expect(verifyRequestUser(req, { supabaseAdmin })).rejects.toThrow(UnauthorizedError)
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run api/_lib/auth.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `supabaseAdmin.js` and `auth.js`**

`api/_lib/supabaseAdmin.js`:
```js
import { createClient } from '@supabase/supabase-js'

export function createSupabaseAdmin() {
  const url = process.env.SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required')
  }
  return createClient(url, serviceRoleKey, { auth: { persistSession: false } })
}
```

`api/_lib/auth.js`:
```js
export class UnauthorizedError extends Error {
  constructor(message = 'Unauthorized') {
    super(message)
    this.name = 'UnauthorizedError'
    this.status = 401
  }
}

export async function verifyRequestUser(req, { supabaseAdmin }) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization
  if (!authHeader?.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing bearer token')
  }
  const token = authHeader.slice('Bearer '.length)
  const { data, error } = await supabaseAdmin.auth.getUser(token)
  if (error || !data?.user) {
    throw new UnauthorizedError('Invalid token')
  }
  return { userId: data.user.id, token }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run api/_lib/auth.test.js`
Expected: PASS — 3 tests.

- [ ] **Step 5: Fix the SPA rewrite so it doesn't swallow `/api/*`**

`vercel.json`:
```json
{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "/api/$1" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

- [ ] **Step 6: Document the new server-only env vars**

Append to `.env.example`:
```
OPENROUTER_API_KEY=sk-or-v1-xxxxx
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
ASSISTANT_MODEL=anthropic/claude-opus-5
```
These are server-side only (read via `process.env` in `api/`, never `import.meta.env`). For local `vercel dev` testing put real values in a local `.env` (already gitignored alongside `.env.local`); for deployed environments set them in the Vercel project's Environment Variables settings.

- [ ] **Step 7: Commit**

```bash
git add api/_lib/supabaseAdmin.js api/_lib/auth.js api/_lib/auth.test.js .env.example vercel.json
git commit -m "feat(assistant): add server-side auth verification and fix /api rewrite"
```

---

### Task 6: `dataTools` — `getOverviewKpis` + `getActivitySeries`

Introduces the shared Supabase test mock used by every remaining backend task.

**Files:**
- Create: `api/_lib/testUtils/fakeSupabase.js`
- Create: `api/_lib/dataTools.js`
- Create: `api/_lib/dataTools.test.js`

**Interfaces:**
- Consumes: `periodHours` from `../../src/lib/periods.js`, `totalReactions`/`pctChange` from `../../src/lib/postMetrics.js`, `buildActivitySeries` from `../../src/lib/activitySeries.js`.
- Produces: `getOverviewKpis(supabaseAdmin, userId, { period }) -> Promise<object>`, `getActivitySeries(supabaseAdmin, userId, { period, granularity }) -> Promise<object>`.

- [ ] **Step 1: Write the shared Supabase mock**

`api/_lib/testUtils/fakeSupabase.js`:
```js
import { vi } from 'vitest'

function makeBuilder(result) {
  const builder = {}
  const methods = ['select', 'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'order', 'limit', 'insert', 'single', 'maybeSingle']
  methods.forEach((m) => { builder[m] = vi.fn(() => builder) })
  builder.then = (resolve) => resolve(result)
  return builder
}

// fixtures: { tableName: result } for a table queried once, or
//           { tableName: [result1, result2, ...] } for a table queried
//           multiple times (consumed in call order). result shape:
//           { data, error, count? } — matches the Supabase JS client.
export function fakeSupabase(fixtures) {
  const counters = {}
  const builders = {}
  const from = vi.fn((table) => {
    const fx = fixtures[table]
    let result
    if (Array.isArray(fx)) {
      const i = counters[table] || 0
      result = fx[Math.min(i, fx.length - 1)]
      counters[table] = i + 1
    } else {
      result = fx ?? { data: [], error: null, count: 0 }
    }
    const builder = makeBuilder(result)
    builders[table] = builders[table] || []
    builders[table].push(builder)
    return builder
  })
  return { from, builders }
}
```

- [ ] **Step 2: Write the failing test**

`api/_lib/dataTools.test.js`:
```js
import { describe, it, expect } from 'vitest'
import { getOverviewKpis, getActivitySeries } from './dataTools.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

describe('getOverviewKpis', () => {
  it('computes counts and period-over-period deltas', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: [
        { data: [
          { likes: 5, comments: 2, shares: 1, reactions: [{ type: 'like', count: 5 }] },
          { likes: 3, comments: 0, shares: 0, reactions: null },
        ], error: null },
        { data: [
          { likes: 10, comments: 4, shares: 2, reactions: null },
        ], error: null },
      ],
      target_companies: { data: [], error: null, count: 3 },
      target_people: { data: [], error: null, count: 2 },
      target_search_terms: { data: [], error: null, count: 5 },
      lists: { data: [], error: null, count: 1 },
    })

    const result = await getOverviewKpis(supabaseAdmin, 'user-1', { period: '30d' })

    expect(result.posts_count).toBe(2)
    expect(result.posts_change).toBe(100)
    expect(result.reactions_total).toBe(8)
    expect(result.comments_count).toBe(2)
    expect(result.shares_count).toBe(1)
    expect(result.companies_count).toBe(3)
    expect(result.people_count).toBe(2)
    expect(result.terms_count).toBe(5)
    expect(result.lists_count).toBe(1)
  })
})

describe('getActivitySeries', () => {
  it('buckets posts into a 7-day series', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: {
        data: [
          { fecha_post: '2026-09-22T10:00:00Z', likes: 1, comments: 0, shares: 0, reactions: null },
          { fecha_post: '2026-09-23T10:00:00Z', likes: 2, comments: 0, shares: 0, reactions: null },
        ],
        error: null,
      },
    })
    const result = await getActivitySeries(supabaseAdmin, 'user-1', { period: '7d', granularity: 'day' })
    expect(result.granularity).toBe('day')
    expect(result.series).toHaveLength(7)
    expect(result.series.reduce((s, b) => s + b.posts, 0)).toBe(2)
  })
})
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run api/_lib/dataTools.test.js`
Expected: FAIL — module not found.

- [ ] **Step 4: Implement**

`api/_lib/dataTools.js`:
```js
import { periodHours } from '../../src/lib/periods.js'
import { totalReactions, pctChange } from '../../src/lib/postMetrics.js'
import { buildActivitySeries } from '../../src/lib/activitySeries.js'

export async function getOverviewKpis(supabaseAdmin, userId, { period = '30d' } = {}) {
  const hours = periodHours(period)
  const now = Date.now()
  const fromISO = new Date(now - hours * 3600000).toISOString()
  const prevFromISO = new Date(now - 2 * hours * 3600000).toISOString()

  const [currRes, prevRes] = await Promise.all([
    supabaseAdmin.from('posts').select('likes, comments, shares, reactions')
      .eq('user_id', userId).gte('fecha_post', fromISO),
    supabaseAdmin.from('posts').select('likes, comments, shares, reactions')
      .eq('user_id', userId).gte('fecha_post', prevFromISO).lt('fecha_post', fromISO),
  ])
  if (currRes.error) throw currRes.error
  if (prevRes.error) throw prevRes.error

  const curr = currRes.data || []
  const prev = prevRes.data || []
  const sum = (rows, key) => rows.reduce((s, p) => s + (key === 'reactions' ? totalReactions(p) : (p[key] || 0)), 0)

  const posts_count = curr.length
  const reactions_total = sum(curr, 'reactions')
  const comments_count = sum(curr, 'comments')
  const shares_count = sum(curr, 'shares')

  const [companies, people, terms, lists] = await Promise.all([
    supabaseAdmin.from('target_companies').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    supabaseAdmin.from('target_people').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    supabaseAdmin.from('target_search_terms').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
    supabaseAdmin.from('lists').select('id', { count: 'exact', head: true }).eq('user_id', userId),
  ])

  return {
    period,
    posts_count, posts_change: pctChange(posts_count, prev.length),
    reactions_total, reactions_change: pctChange(reactions_total, sum(prev, 'reactions')),
    comments_count, comments_change: pctChange(comments_count, sum(prev, 'comments')),
    shares_count, shares_change: pctChange(shares_count, sum(prev, 'shares')),
    companies_count: companies.count ?? 0,
    people_count: people.count ?? 0,
    terms_count: terms.count ?? 0,
    lists_count: lists.count ?? 0,
  }
}

const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const HOUR_LABELS = Array.from({ length: 24 }, (_, h) => `${h}:00`)

export async function getActivitySeries(supabaseAdmin, userId, { period = '7d', granularity = 'day' } = {}) {
  const hours = periodHours(period)
  const fromISO = new Date(Date.now() - hours * 3600000).toISOString()
  const { data, error } = await supabaseAdmin.from('posts')
    .select('fecha_post, created_at, likes, comments, shares, reactions')
    .eq('user_id', userId).gte('fecha_post', fromISO)
  if (error) throw error

  const labels = granularity === 'hour' ? HOUR_LABELS : DAY_LABELS
  const series = buildActivitySeries(data || [], granularity, labels, totalReactions)
  return { period, granularity, series }
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run api/_lib/dataTools.test.js`
Expected: PASS — 2 tests.

- [ ] **Step 6: Commit**

```bash
git add api/_lib/testUtils/fakeSupabase.js api/_lib/dataTools.js api/_lib/dataTools.test.js
git commit -m "feat(assistant): add getOverviewKpis and getActivitySeries data tools"
```

---

### Task 7: `dataTools` — `getPostsBreakdown` + `getReactionsBreakdown`

**Files:**
- Modify: `api/_lib/dataTools.js`
- Modify: `api/_lib/dataTools.test.js`

**Interfaces:**
- Consumes: `normalizeContentTypes` from `../../src/lib/contentType.js`.
- Produces: `getPostsBreakdown(supabaseAdmin, userId, { period, dimension }) -> Promise<object>`, `getReactionsBreakdown(supabaseAdmin, userId, { period }) -> Promise<object>`.

- [ ] **Step 1: Add the failing tests**

Append to `api/_lib/dataTools.test.js`:
```js
import { getPostsBreakdown, getReactionsBreakdown } from './dataTools.js'

describe('getPostsBreakdown', () => {
  it('breaks down by content type', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: { data: [{ id: 'p1', content_type: ['image'] }, { id: 'p2', content_type: ['image', 'video'] }], error: null },
    })
    const result = await getPostsBreakdown(supabaseAdmin, 'user-1', { period: '30d', dimension: 'contentType' })
    expect(result.breakdown).toEqual(expect.arrayContaining([
      { label: 'image', count: 2 },
      { label: 'video', count: 1 },
    ]))
  })

  it('breaks down by category, falling back across label columns', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: { data: [{ id: 'p1' }, { id: 'p2' }], error: null },
      post_categories: { data: [{ post_id: 'p1', category: 'IA' }, { post_id: 'p2', category: 'IA' }], error: null },
    })
    const result = await getPostsBreakdown(supabaseAdmin, 'user-1', { period: '30d', dimension: 'category' })
    expect(result.breakdown).toEqual([{ label: 'IA', count: 2 }])
  })
})

describe('getReactionsBreakdown', () => {
  it('sums reaction counts by type, falling back to likes', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: { data: [
        { reactions: [{ type: 'like', count: 3 }, { type: 'celebrate', count: 1 }] },
        { reactions: null, likes: 4 },
      ], error: null },
    })
    const result = await getReactionsBreakdown(supabaseAdmin, 'user-1', { period: '30d' })
    expect(result.breakdown).toEqual(expect.arrayContaining([
      { type: 'like', count: 7 },
      { type: 'celebrate', count: 1 },
    ]))
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run api/_lib/dataTools.test.js`
Expected: FAIL — `getPostsBreakdown`/`getReactionsBreakdown` are not exported.

- [ ] **Step 3: Implement**

Append to `api/_lib/dataTools.js`:
```js
import { normalizeContentTypes } from '../../src/lib/contentType.js'

export async function getPostsBreakdown(supabaseAdmin, userId, { period = '30d', dimension = 'contentType' } = {}) {
  const hours = periodHours(period)
  const fromISO = new Date(Date.now() - hours * 3600000).toISOString()
  const { data: posts, error } = await supabaseAdmin.from('posts')
    .select('id, content_type').eq('user_id', userId).gte('fecha_post', fromISO)
  if (error) throw error

  if (dimension === 'contentType') {
    const counts = {}
    ;(posts || []).forEach((p) => {
      normalizeContentTypes(p.content_type).forEach((ct) => { counts[ct] = (counts[ct] || 0) + 1 })
    })
    return { period, dimension, breakdown: Object.entries(counts).map(([label, count]) => ({ label, count })) }
  }

  const postIds = (posts || []).map((p) => p.id)
  if (postIds.length === 0) return { period, dimension, breakdown: [] }

  const table = dimension === 'topic' ? 'post_topics' : 'post_categories'
  const { data: rows, error: rowsErr } = await supabaseAdmin.from(table).select('*').in('post_id', postIds.slice(0, 500))
  if (rowsErr) throw rowsErr

  const counts = {}
  ;(rows || []).forEach((r) => {
    const label = r.canonical || r.display || r.topic || r.category || r.name
    if (!label) return
    counts[label] = (counts[label] || 0) + 1
  })
  return { period, dimension, breakdown: Object.entries(counts).map(([label, count]) => ({ label, count })) }
}

export async function getReactionsBreakdown(supabaseAdmin, userId, { period = '30d' } = {}) {
  const hours = periodHours(period)
  const fromISO = new Date(Date.now() - hours * 3600000).toISOString()
  const { data, error } = await supabaseAdmin.from('posts')
    .select('reactions, likes').eq('user_id', userId).gte('fecha_post', fromISO)
  if (error) throw error

  const counts = {}
  ;(data || []).forEach((p) => {
    if (Array.isArray(p.reactions) && p.reactions.length > 0) {
      p.reactions.forEach((r) => { counts[r.type] = (counts[r.type] || 0) + (r.count || 0) })
    } else if (p.likes) {
      counts.like = (counts.like || 0) + p.likes
    }
  })
  return { period, breakdown: Object.entries(counts).map(([type, count]) => ({ type, count })) }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run api/_lib/dataTools.test.js`
Expected: PASS — 4 tests.

- [ ] **Step 5: Commit**

```bash
git add api/_lib/dataTools.js api/_lib/dataTools.test.js
git commit -m "feat(assistant): add getPostsBreakdown and getReactionsBreakdown data tools"
```

---

### Task 8: `dataTools` — `getTopItems` + `getCategoryBreakdown` + `TOOL_DEFINITIONS`

**Files:**
- Modify: `api/_lib/dataTools.js`
- Modify: `api/_lib/dataTools.test.js`

**Interfaces:**
- Produces: `getTopItems(supabaseAdmin, userId, { entity, metric, limit }) -> Promise<object>`, `getCategoryBreakdown(supabaseAdmin, userId) -> Promise<object>`, `DATA_TOOLS` (name -> function map), `TOOL_DEFINITIONS` (OpenAI/OpenRouter tool-calling JSON schemas, including the terminal `render_blocks` tool consumed by Task 12).

- [ ] **Step 1: Add the failing tests**

Append to `api/_lib/dataTools.test.js`:
```js
import { getTopItems, getCategoryBreakdown, DATA_TOOLS, TOOL_DEFINITIONS } from './dataTools.js'

describe('getTopItems', () => {
  it('ranks companies by post count', async () => {
    const supabaseAdmin = fakeSupabase({
      target_companies: { data: [{ id: 'c1', name: 'Acme' }, { id: 'c2', name: 'Globex' }], error: null },
      posts: { data: [
        { author_name: 'Acme', search_term: null, likes: 1, comments: 0, shares: 0, reactions: null },
        { author_name: 'Acme', search_term: null, likes: 1, comments: 0, shares: 0, reactions: null },
        { author_name: 'Globex', search_term: null, likes: 1, comments: 0, shares: 0, reactions: null },
      ], error: null },
    })
    const result = await getTopItems(supabaseAdmin, 'user-1', { entity: 'companies', metric: 'posts', limit: 5 })
    expect(result.items).toEqual([{ label: 'Acme', value: 2 }, { label: 'Globex', value: 1 }])
  })
})

describe('getCategoryBreakdown', () => {
  it('counts items assigned to each category', async () => {
    const supabaseAdmin = fakeSupabase({
      categories: { data: [{ id: 'cat1', name: 'Clientes' }], error: null },
      category_items: { data: [
        { category_id: 'cat1', item_type: 'company', item_id: 'c1' },
        { category_id: 'cat1', item_type: 'person', item_id: 'p1' },
      ], error: null },
    })
    const result = await getCategoryBreakdown(supabaseAdmin, 'user-1')
    expect(result.breakdown).toEqual([{ label: 'Clientes', item_count: 2 }])
  })
})

describe('TOOL_DEFINITIONS', () => {
  it('has one entry per data tool plus the terminal render_blocks tool', () => {
    const names = TOOL_DEFINITIONS.map((t) => t.function.name)
    expect(names).toEqual(expect.arrayContaining([...Object.keys(DATA_TOOLS), 'render_blocks']))
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run api/_lib/dataTools.test.js`
Expected: FAIL — new exports missing.

- [ ] **Step 3: Implement**

Append to `api/_lib/dataTools.js`:
```js
const ENTITY_TABLE = { companies: 'target_companies', people: 'target_people', terms: 'target_search_terms' }

export async function getTopItems(supabaseAdmin, userId, { entity, metric = 'posts', limit = 5 } = {}) {
  const cappedLimit = Math.min(limit, 20)

  if (entity === 'lists') {
    const { data, error } = await supabaseAdmin.from('lists').select('id, name').eq('user_id', userId).order('name').limit(cappedLimit)
    if (error) throw error
    return { entity, metric, items: (data || []).map((l) => ({ label: l.name, value: null })) }
  }

  const table = ENTITY_TABLE[entity]
  if (!table) throw new Error(`Unknown entity: ${entity}`)
  const nameCol = entity === 'terms' ? 'term' : 'name'
  const sourceType = entity === 'companies' ? 'company' : entity === 'people' ? 'person' : 'term'
  const matchKey = entity === 'terms' ? 'search_term' : 'author_name'

  const { data: targets, error: targetsErr } = await supabaseAdmin.from(table)
    .select(`id, ${nameCol}`).eq('user_id', userId).eq('active', true)
  if (targetsErr) throw targetsErr

  const { data: posts, error: postsErr } = await supabaseAdmin.from('posts')
    .select('author_name, search_term, likes, comments, shares, reactions')
    .eq('user_id', userId).eq('source_type', sourceType)
  if (postsErr) throw postsErr

  const totals = {}
  ;(posts || []).forEach((p) => {
    const key = p[matchKey]
    if (!key) return
    if (!totals[key]) totals[key] = { posts: 0, reactions: 0 }
    totals[key].posts += 1
    totals[key].reactions += totalReactions(p)
  })

  const items = (targets || [])
    .map((t) => {
      const label = t[nameCol]
      const bucket = totals[label] || { posts: 0, reactions: 0 }
      return { label, value: metric === 'reactions' ? bucket.reactions : bucket.posts }
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, cappedLimit)

  return { entity, metric, items }
}

export async function getCategoryBreakdown(supabaseAdmin, userId) {
  const { data: categories, error: catErr } = await supabaseAdmin.from('categories').select('id, name').eq('user_id', userId)
  if (catErr) throw catErr
  const { data: items, error: itemsErr } = await supabaseAdmin.from('category_items').select('category_id, item_type, item_id').eq('user_id', userId)
  if (itemsErr) throw itemsErr

  const nameByCategoryId = Object.fromEntries((categories || []).map((c) => [c.id, c.name]))
  const counts = {}
  ;(items || []).forEach((it) => {
    const label = nameByCategoryId[it.category_id]
    if (!label) return
    counts[label] = (counts[label] || 0) + 1
  })
  return { breakdown: Object.entries(counts).map(([label, item_count]) => ({ label, item_count })) }
}

export const DATA_TOOLS = {
  getOverviewKpis, getActivitySeries, getPostsBreakdown, getReactionsBreakdown, getTopItems, getCategoryBreakdown,
}

const PERIOD_ENUM = { type: 'string', enum: ['24h', '7d', '30d', '90d'] }

export const TOOL_DEFINITIONS = [
  { type: 'function', function: {
    name: 'getOverviewKpis',
    description: 'Totales y variación porcentual vs. el periodo anterior para posts, reacciones, comentarios y shares, más conteos actuales de empresas, personas, términos y listas monitorizadas.',
    parameters: { type: 'object', properties: { period: PERIOD_ENUM }, required: [] },
  } },
  { type: 'function', function: {
    name: 'getActivitySeries',
    description: 'Serie temporal de posts y reacciones para graficar la evolución de actividad.',
    parameters: { type: 'object', properties: { period: PERIOD_ENUM, granularity: { type: 'string', enum: ['day', 'hour'] } }, required: [] },
  } },
  { type: 'function', function: {
    name: 'getPostsBreakdown',
    description: 'Desglose de posts por tipo de contenido, categoría o tema durante un periodo.',
    parameters: { type: 'object', properties: { period: PERIOD_ENUM, dimension: { type: 'string', enum: ['contentType', 'category', 'topic'] } }, required: ['dimension'] },
  } },
  { type: 'function', function: {
    name: 'getReactionsBreakdown',
    description: 'Desglose de reacciones por tipo (like, celebrate, support, etc.) durante un periodo.',
    parameters: { type: 'object', properties: { period: PERIOD_ENUM }, required: [] },
  } },
  { type: 'function', function: {
    name: 'getTopItems',
    description: 'Ranking de empresas, personas, términos o listas por número de posts o reacciones.',
    parameters: { type: 'object', properties: {
      entity: { type: 'string', enum: ['companies', 'people', 'terms', 'lists'] },
      metric: { type: 'string', enum: ['posts', 'reactions'] },
      limit: { type: 'integer', minimum: 1, maximum: 20 },
    }, required: ['entity'] },
  } },
  { type: 'function', function: {
    name: 'getCategoryBreakdown',
    description: 'Número de empresas, personas y términos asignados a cada categoría personalizada del usuario.',
    parameters: { type: 'object', properties: {}, required: [] },
  } },
  { type: 'function', function: {
    name: 'render_blocks',
    description: 'Entrega la respuesta final al usuario como una lista de bloques tipados (text/kpi/chart/table). Debe ser la última llamada del turno; no respondas en texto plano fuera de esta tool.',
    parameters: { type: 'object', properties: {
      blocks: { type: 'array', items: { type: 'object' }, description: 'Bloques con forma { type: "text"|"kpi"|"chart"|"table", ... } — contrato en src/lib/blocks.js.' },
    }, required: ['blocks'] },
  } },
]
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run api/_lib/dataTools.test.js`
Expected: PASS — 7 tests.

- [ ] **Step 5: Commit**

```bash
git add api/_lib/dataTools.js api/_lib/dataTools.test.js
git commit -m "feat(assistant): add getTopItems, getCategoryBreakdown and TOOL_DEFINITIONS"
```

---

### Task 9: `runScopedQuery` — whitelisted escape hatch

**Files:**
- Create: `api/_lib/scopedQuery.js`
- Create: `api/_lib/scopedQuery.test.js`

**Interfaces:**
- Produces: `runScopedQuery(supabaseAdmin, userId, query) -> Promise<{ table, rows }>`, `ScopedQueryError`.

- [ ] **Step 1: Write the failing test**

`api/_lib/scopedQuery.test.js`:
```js
import { describe, it, expect } from 'vitest'
import { runScopedQuery, ScopedQueryError } from './scopedQuery.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

describe('runScopedQuery', () => {
  it('runs a whitelisted query and always injects user_id', async () => {
    const supabaseAdmin = fakeSupabase({ posts: { data: [{ id: 'p1' }], error: null } })
    const result = await runScopedQuery(supabaseAdmin, 'user-1', { table: 'posts', columns: ['id'] })
    expect(result).toEqual({ table: 'posts', rows: [{ id: 'p1' }] })
    expect(supabaseAdmin.builders.posts[0].eq).toHaveBeenCalledWith('user_id', 'user-1')
  })

  it('rejects a table outside the whitelist', async () => {
    const supabaseAdmin = fakeSupabase({})
    await expect(runScopedQuery(supabaseAdmin, 'user-1', { table: 'auth_users', columns: ['id'] }))
      .rejects.toThrow(ScopedQueryError)
  })

  it('rejects a column outside the whitelist', async () => {
    const supabaseAdmin = fakeSupabase({})
    await expect(runScopedQuery(supabaseAdmin, 'user-1', { table: 'posts', columns: ['secret_column'] }))
      .rejects.toThrow(ScopedQueryError)
  })

  it('rejects an operator outside the whitelist', async () => {
    const supabaseAdmin = fakeSupabase({})
    await expect(runScopedQuery(supabaseAdmin, 'user-1', {
      table: 'posts', columns: ['id'], filters: [{ column: 'id', operator: 'raw_sql', value: '1=1' }],
    })).rejects.toThrow(ScopedQueryError)
  })

  it('caps limit at the maximum allowed', async () => {
    const supabaseAdmin = fakeSupabase({ posts: { data: [], error: null } })
    await runScopedQuery(supabaseAdmin, 'user-1', { table: 'posts', columns: ['id'], limit: 9999 })
    expect(supabaseAdmin.builders.posts[0].limit).toHaveBeenCalledWith(100)
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run api/_lib/scopedQuery.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`api/_lib/scopedQuery.js`:
```js
const ALLOWED_TABLES = {
  posts: ['id', 'author_name', 'titulo', 'url', 'source_type', 'search_term', 'likes', 'comments', 'shares', 'content_type', 'fecha_post', 'created_at'],
  target_companies: ['id', 'name', 'url', 'active', 'created_at'],
  target_people: ['id', 'name', 'url', 'active', 'created_at'],
  target_search_terms: ['id', 'term', 'active', 'created_at'],
  lists: ['id', 'name', 'created_at'],
  categories: ['id', 'name', 'created_at'],
}

const ALLOWED_OPERATORS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte']
const MAX_LIMIT = 100
const MAX_RANGE_DAYS = 90

export class ScopedQueryError extends Error {}

export async function runScopedQuery(supabaseAdmin, userId, query) {
  const { table, columns, filters = [], orderBy, limit = 20 } = query || {}

  if (!ALLOWED_TABLES[table]) throw new ScopedQueryError(`Table not allowed: ${table}`)
  const allowedCols = ALLOWED_TABLES[table]

  const requestedCols = columns && columns.length > 0 ? columns : allowedCols
  const badCol = requestedCols.find((c) => !allowedCols.includes(c))
  if (badCol) throw new ScopedQueryError(`Column not allowed: ${badCol}`)

  filters.forEach((f) => {
    if (!allowedCols.includes(f.column)) throw new ScopedQueryError(`Filter column not allowed: ${f.column}`)
    if (!ALLOWED_OPERATORS.includes(f.operator)) throw new ScopedQueryError(`Operator not allowed: ${f.operator}`)
  })
  if (orderBy && !allowedCols.includes(orderBy.column)) {
    throw new ScopedQueryError(`Order column not allowed: ${orderBy.column}`)
  }

  const cappedLimit = Math.min(Number(limit) || 20, MAX_LIMIT)

  let q = supabaseAdmin.from(table).select(requestedCols.join(', ')).eq('user_id', userId)

  const dateColumn = allowedCols.includes('fecha_post') ? 'fecha_post' : (allowedCols.includes('created_at') ? 'created_at' : null)
  if (dateColumn) {
    const minDate = new Date(Date.now() - MAX_RANGE_DAYS * 86400000).toISOString()
    q = q.gte(dateColumn, minDate)
  }

  filters.forEach((f) => { q = q[f.operator](f.column, f.value) })
  if (orderBy) q = q.order(orderBy.column, { ascending: orderBy.direction !== 'desc' })
  q = q.limit(cappedLimit)

  const { data, error } = await q
  if (error) throw error
  return { table, rows: data || [] }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run api/_lib/scopedQuery.test.js`
Expected: PASS — 5 tests.

- [ ] **Step 5: Register it as a callable tool alongside the predefined ones**

In `api/_lib/dataTools.js`, add one more entry to `TOOL_DEFINITIONS` (after `getCategoryBreakdown`, before `render_blocks`):
```js
  { type: 'function', function: {
    name: 'runScopedQuery',
    description: 'Escape acotado de solo lectura para preguntas que no encajan en las tools anteriores. Tabla y columnas deben venir de una whitelist fija; sin joins, sin escritura, límite máximo 100 filas, 90 días de rango.',
    parameters: { type: 'object', properties: {
      table: { type: 'string', enum: ['posts', 'target_companies', 'target_people', 'target_search_terms', 'lists', 'categories'] },
      columns: { type: 'array', items: { type: 'string' } },
      filters: { type: 'array', items: { type: 'object', properties: {
        column: { type: 'string' }, operator: { type: 'string', enum: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'] }, value: {},
      }, required: ['column', 'operator', 'value'] } },
      orderBy: { type: 'object', properties: { column: { type: 'string' }, direction: { type: 'string', enum: ['asc', 'desc'] } } },
      limit: { type: 'integer', minimum: 1, maximum: 100 },
    }, required: ['table'] },
  } },
```

- [ ] **Step 6: Run the full suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add api/_lib/scopedQuery.js api/_lib/scopedQuery.test.js api/_lib/dataTools.js
git commit -m "feat(assistant): add runScopedQuery whitelisted escape hatch"
```

---

### Task 10: Shared block contract

**Files:**
- Create: `src/lib/blocks.js`
- Create: `src/lib/blocks.test.js`

**Interfaces:**
- Produces: `BLOCK_TYPES` (`['text','kpi','chart','table']`), `isValidBlock(block) -> boolean`. Consumed by `api/_lib/assistantChat.js` (Task 12) and `src/components/assistant/MessageRenderer.jsx` (Task 16).

- [ ] **Step 1: Write the failing test**

`src/lib/blocks.test.js`:
```js
import { describe, it, expect } from 'vitest'
import { isValidBlock } from './blocks'

describe('isValidBlock', () => {
  it('accepts a valid text block', () => {
    expect(isValidBlock({ type: 'text', content: 'hola' })).toBe(true)
  })
  it('accepts a valid kpi block', () => {
    expect(isValidBlock({ type: 'kpi', label: 'Posts', value: 217 })).toBe(true)
  })
  it('accepts a valid chart block', () => {
    expect(isValidBlock({ type: 'chart', chartType: 'line', title: 'x', data: [], xKey: 'day', yKeys: ['posts'] })).toBe(true)
  })
  it('accepts a valid table block', () => {
    expect(isValidBlock({ type: 'table', columns: [], rows: [] })).toBe(true)
  })
  it('rejects an unknown type', () => {
    expect(isValidBlock({ type: 'video', url: 'x' })).toBe(false)
  })
  it('rejects a text block missing content', () => {
    expect(isValidBlock({ type: 'text' })).toBe(false)
  })
  it('rejects null/undefined', () => {
    expect(isValidBlock(null)).toBe(false)
    expect(isValidBlock(undefined)).toBe(false)
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/blocks.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`src/lib/blocks.js`:
```js
export const BLOCK_TYPES = ['text', 'kpi', 'chart', 'table']

export function isValidBlock(block) {
  if (!block || typeof block !== 'object') return false
  if (!BLOCK_TYPES.includes(block.type)) return false
  switch (block.type) {
    case 'text':
      return typeof block.content === 'string'
    case 'kpi':
      return typeof block.label === 'string' && (typeof block.value === 'number' || typeof block.value === 'string')
    case 'chart':
      return ['line', 'area', 'bar', 'pie'].includes(block.chartType)
        && typeof block.title === 'string' && Array.isArray(block.data)
        && typeof block.xKey === 'string' && Array.isArray(block.yKeys)
    case 'table':
      return Array.isArray(block.columns) && Array.isArray(block.rows)
    default:
      return false
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/lib/blocks.test.js`
Expected: PASS — 7 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/blocks.js src/lib/blocks.test.js
git commit -m "feat(assistant): add shared block type contract"
```

---

### Task 11: OpenRouter client wrapper

**Files:**
- Modify: `package.json` (add `openai` dependency)
- Create: `api/_lib/openrouterClient.js`
- Create: `api/_lib/openrouterClient.test.js`

**Interfaces:**
- Produces: `createOpenRouterClient({ apiKey? }) -> OpenAI`, `getAssistantModel() -> string`.

- [ ] **Step 1: Install the dependency**

```bash
npm install openai@^4.68.4
```

- [ ] **Step 2: Write the failing test**

`api/_lib/openrouterClient.test.js`:
```js
import { describe, it, expect, afterEach } from 'vitest'
import { createOpenRouterClient, getAssistantModel } from './openrouterClient.js'

describe('createOpenRouterClient', () => {
  afterEach(() => { delete process.env.OPENROUTER_API_KEY })

  it('throws when no API key is configured', () => {
    expect(() => createOpenRouterClient({ apiKey: undefined })).toThrow('OPENROUTER_API_KEY')
  })

  it('points the client at the OpenRouter base URL', () => {
    const client = createOpenRouterClient({ apiKey: 'test-key' })
    expect(client.baseURL).toBe('https://openrouter.ai/api/v1')
  })
})

describe('getAssistantModel', () => {
  afterEach(() => { delete process.env.ASSISTANT_MODEL })

  it('defaults to anthropic/claude-opus-5', () => {
    expect(getAssistantModel()).toBe('anthropic/claude-opus-5')
  })

  it('reads ASSISTANT_MODEL when set', () => {
    process.env.ASSISTANT_MODEL = 'anthropic/claude-sonnet-5'
    expect(getAssistantModel()).toBe('anthropic/claude-sonnet-5')
  })
})
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run api/_lib/openrouterClient.test.js`
Expected: FAIL — module not found.

- [ ] **Step 4: Implement**

`api/_lib/openrouterClient.js`:
```js
import OpenAI from 'openai'

export function createOpenRouterClient({ apiKey = process.env.OPENROUTER_API_KEY } = {}) {
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is required')
  return new OpenAI({ apiKey, baseURL: 'https://openrouter.ai/api/v1' })
}

export function getAssistantModel() {
  return process.env.ASSISTANT_MODEL || 'anthropic/claude-opus-5'
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run api/_lib/openrouterClient.test.js`
Expected: PASS — 4 tests.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json api/_lib/openrouterClient.js api/_lib/openrouterClient.test.js
git commit -m "feat(assistant): add OpenRouter client factory"
```

---

### Task 12: `assistantChat` — tool-calling loop

The core orchestration. Fully unit-testable with a mocked OpenRouter client — no real network or credentials needed.

**Files:**
- Create: `api/_lib/assistantChat.js`
- Create: `api/_lib/assistantChat.test.js`

**Interfaces:**
- Consumes: `DATA_TOOLS`, `TOOL_DEFINITIONS` from `./dataTools.js`; `runScopedQuery` from `./scopedQuery.js`; `isValidBlock` from `../../src/lib/blocks.js`.
- Produces: `runAssistantChat({ userId, messages, openrouter, model, supabaseAdmin }) -> Promise<{ blocks, toolsUsed, model }>`.

- [ ] **Step 1: Write the failing tests**

`api/_lib/assistantChat.test.js`:
```js
import { describe, it, expect, vi } from 'vitest'
import { runAssistantChat } from './assistantChat.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

function toolCallCompletion(name, args) {
  return { choices: [{ message: { role: 'assistant', tool_calls: [
    { id: 'call_1', function: { name, arguments: JSON.stringify(args) } },
  ] } }] }
}
function textCompletion(content) {
  return { choices: [{ message: { role: 'assistant', content, tool_calls: undefined } }] }
}

describe('runAssistantChat', () => {
  it('executes a data tool then terminates on render_blocks', async () => {
    const supabaseAdmin = fakeSupabase({
      posts: [{ data: [{ likes: 1, comments: 0, shares: 0, reactions: null }], error: null }, { data: [], error: null }],
      target_companies: { data: [], error: null, count: 0 },
      target_people: { data: [], error: null, count: 0 },
      target_search_terms: { data: [], error: null, count: 0 },
      lists: { data: [], error: null, count: 0 },
    })
    const create = vi.fn()
      .mockResolvedValueOnce(toolCallCompletion('getOverviewKpis', { period: '7d' }))
      .mockResolvedValueOnce(toolCallCompletion('render_blocks', { blocks: [{ type: 'text', content: 'Tuviste 1 post.' }] }))
    const openrouter = { chat: { completions: { create } } }

    const result = await runAssistantChat({
      userId: 'user-1', messages: [{ role: 'user', content: '¿Cuántos posts tuve?' }],
      openrouter, model: 'test-model', supabaseAdmin,
    })

    expect(result.blocks).toEqual([{ type: 'text', content: 'Tuviste 1 post.' }])
    expect(result.toolsUsed).toHaveLength(1)
    expect(result.toolsUsed[0].tool).toBe('getOverviewKpis')
    expect(create).toHaveBeenCalledTimes(2)
  })

  it('accepts a direct text answer with no tool calls', async () => {
    const supabaseAdmin = fakeSupabase({})
    const create = vi.fn().mockResolvedValueOnce(textCompletion('Hola, ¿en qué te ayudo?'))
    const openrouter = { chat: { completions: { create } } }

    const result = await runAssistantChat({
      userId: 'user-1', messages: [{ role: 'user', content: 'hola' }],
      openrouter, model: 'test-model', supabaseAdmin,
    })

    expect(result.blocks).toEqual([{ type: 'text', content: 'Hola, ¿en qué te ayudo?' }])
  })

  it('falls back after the max iteration count without ever calling render_blocks', async () => {
    const supabaseAdmin = fakeSupabase({ categories: { data: [], error: null }, category_items: { data: [], error: null } })
    const create = vi.fn().mockResolvedValue(toolCallCompletion('getCategoryBreakdown', {}))
    const openrouter = { chat: { completions: { create } } }

    const result = await runAssistantChat({
      userId: 'user-1', messages: [{ role: 'user', content: '?' }],
      openrouter, model: 'test-model', supabaseAdmin,
    })

    expect(create).toHaveBeenCalledTimes(6)
    expect(result.blocks[0].type).toBe('text')
  })

  it('records a tool error without throwing, and lets the model see it', async () => {
    const supabaseAdmin = fakeSupabase({})
    const create = vi.fn()
      .mockResolvedValueOnce(toolCallCompletion('getTopItems', { entity: 'unknown-entity' }))
      .mockResolvedValueOnce(toolCallCompletion('render_blocks', { blocks: [{ type: 'text', content: 'No pude calcular eso.' }] }))
    const openrouter = { chat: { completions: { create } } }

    const result = await runAssistantChat({
      userId: 'user-1', messages: [{ role: 'user', content: 'top items?' }],
      openrouter, model: 'test-model', supabaseAdmin,
    })

    expect(result.toolsUsed[0].result.error).toMatch(/Unknown entity/)
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run api/_lib/assistantChat.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`api/_lib/assistantChat.js`:
```js
import { DATA_TOOLS, TOOL_DEFINITIONS } from './dataTools.js'
import { runScopedQuery } from './scopedQuery.js'
import { isValidBlock } from '../../src/lib/blocks.js'

const MAX_TOOL_ITERATIONS = 6
const SYSTEM_PROMPT = 'Eres el asistente de BusinessClipping. Respondes preguntas sobre la actividad de LinkedIn del usuario usando exclusivamente las tools disponibles (nunca inventes cifras). Cuando tengas la respuesta final, LLAMA a render_blocks con un array de bloques: siempre un bloque {type:"text"} con el resumen en español, y opcionalmente bloques {type:"kpi"} y {type:"chart"} con los datos relevantes. No respondas en texto plano fuera de render_blocks salvo un saludo simple sin datos.'

async function executeTool(name, args, { supabaseAdmin, userId }) {
  if (name === 'runScopedQuery') return runScopedQuery(supabaseAdmin, userId, args)
  const fn = DATA_TOOLS[name]
  if (!fn) throw new Error(`Unknown tool: ${name}`)
  return fn(supabaseAdmin, userId, args)
}

export async function runAssistantChat({ userId, messages, openrouter, model, supabaseAdmin }) {
  const history = [{ role: 'system', content: SYSTEM_PROMPT }, ...messages]
  const toolsUsed = []

  for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
    const completion = await openrouter.chat.completions.create({ model, messages: history, tools: TOOL_DEFINITIONS })
    const msg = completion.choices[0].message
    history.push(msg)

    const renderCall = (msg.tool_calls || []).find((c) => c.function.name === 'render_blocks')
    if (renderCall) {
      const args = JSON.parse(renderCall.function.arguments)
      return { blocks: (args.blocks || []).filter(isValidBlock), toolsUsed, model }
    }

    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      return { blocks: [{ type: 'text', content: msg.content || '' }], toolsUsed, model }
    }

    for (const call of msg.tool_calls) {
      const args = call.function.arguments ? JSON.parse(call.function.arguments) : {}
      let result
      let isError = false
      try {
        result = await executeTool(call.function.name, args, { supabaseAdmin, userId })
      } catch (err) {
        result = { error: err.message }
        isError = true
      }
      toolsUsed.push({ tool: call.function.name, args, result })
      history.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result), ...(isError ? { is_error: true } : {}) })
    }
  }

  return { blocks: [{ type: 'text', content: 'No pude completar la respuesta, intenta reformular la pregunta.' }], toolsUsed, model }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run api/_lib/assistantChat.test.js`
Expected: PASS — 4 tests.

- [ ] **Step 5: Commit**

```bash
git add api/_lib/assistantChat.js api/_lib/assistantChat.test.js
git commit -m "feat(assistant): add OpenRouter tool-calling loop"
```

---

### Task 13: `/api/assistant` Vercel handler + persistence

This wires the tested logic above into an actual Vercel Function. The handler itself is thin glue (auth → run loop → persist → respond) and is verified manually in Task 20, not with Vitest — `runAssistantChat` and `verifyRequestUser` already carry the real logic's test coverage.

**Files:**
- Modify: `package.json` (add `vercel` devDependency + `dev:api` script)
- Create: `api/assistant.js`

- [ ] **Step 1: Add the Vercel CLI for local testing**

```bash
npm install -D vercel@^37.6.2
```

Add to `package.json` `"scripts"`:
```json
"dev:api": "vercel dev"
```

- [ ] **Step 2: Implement the handler**

`api/assistant.js`:
```js
import { verifyRequestUser, UnauthorizedError } from './_lib/auth.js'
import { createSupabaseAdmin } from './_lib/supabaseAdmin.js'
import { createOpenRouterClient, getAssistantModel } from './_lib/openrouterClient.js'
import { runAssistantChat } from './_lib/assistantChat.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return }

  const supabaseAdmin = createSupabaseAdmin()
  let userId
  try {
    ;({ userId } = await verifyRequestUser(req, { supabaseAdmin }))
  } catch (err) {
    if (err instanceof UnauthorizedError) { res.status(401).json({ error: err.message }); return }
    throw err
  }

  const { messages, conversationId: incomingConversationId } = req.body || {}
  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'messages is required' }); return
  }

  let result
  try {
    result = await runAssistantChat({
      userId, messages, supabaseAdmin,
      openrouter: createOpenRouterClient(), model: getAssistantModel(),
    })
  } catch (err) {
    res.status(500).json({ error: 'assistant_failed', message: err.message }); return
  }

  let conversationId = incomingConversationId
  if (!conversationId) {
    const { data, error } = await supabaseAdmin.from('assistant_conversations').insert({ user_id: userId }).select('id').single()
    if (error) { res.status(500).json({ error: 'conversation_failed' }); return }
    conversationId = data.id
  }

  const lastUserMessage = messages[messages.length - 1]
  await supabaseAdmin.from('assistant_messages').insert([
    { conversation_id: conversationId, user_id: userId, role: 'user', content: lastUserMessage.content, model: null, tools_used: null },
    { conversation_id: conversationId, user_id: userId, role: 'assistant', content: result.blocks, model: result.model, tools_used: result.toolsUsed },
  ])

  res.status(200).json({ conversationId, blocks: result.blocks })
}
```

- [ ] **Step 3: Run the full test suite (no regressions)**

Run: `npm test`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json api/assistant.js
git commit -m "feat(assistant): add POST /api/assistant handler"
```

---

### Task 14: `/api/insights` — lazy daily cache

**Files:**
- Create: `api/_lib/insights.js`
- Create: `api/_lib/insights.test.js`
- Create: `api/insights.js`

**Interfaces:**
- Produces: `getOrGenerateInsight({ userId, date, supabaseAdmin, openrouter, model }) -> Promise<{ blocks, cached }>`.

- [ ] **Step 1: Write the failing tests**

`api/_lib/insights.test.js`:
```js
import { describe, it, expect, vi } from 'vitest'
import { getOrGenerateInsight } from './insights.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

describe('getOrGenerateInsight', () => {
  it('returns the cached row without calling the model', async () => {
    const cachedBlocks = [{ type: 'text', content: 'ya generado' }]
    const supabaseAdmin = fakeSupabase({ insights: { data: { blocks: cachedBlocks }, error: null } })
    const create = vi.fn()
    const openrouter = { chat: { completions: { create } } }

    const result = await getOrGenerateInsight({ userId: 'user-1', date: '2026-09-29', supabaseAdmin, openrouter, model: 'test-model' })

    expect(result).toEqual({ blocks: cachedBlocks, cached: true })
    expect(create).not.toHaveBeenCalled()
  })

  it('generates, persists and returns a fresh insight on a cache miss', async () => {
    const supabaseAdmin = fakeSupabase({
      insights: [{ data: null, error: null }, { data: null, error: null }],
      posts: [{ data: [{ likes: 1, comments: 0, shares: 0, reactions: null, fecha_post: '2026-09-28T10:00:00Z' }], error: null }, { data: [], error: null }],
      target_companies: { data: [], error: null, count: 0 },
      target_people: { data: [], error: null, count: 0 },
      target_search_terms: { data: [], error: null, count: 0 },
      lists: { data: [], error: null, count: 0 },
    })
    const create = vi.fn().mockResolvedValue({ choices: [{ message: { content: 'Tuviste 1 post esta semana.' } }] })
    const openrouter = { chat: { completions: { create } } }

    const result = await getOrGenerateInsight({ userId: 'user-1', date: '2026-09-29', supabaseAdmin, openrouter, model: 'test-model' })

    expect(result.cached).toBe(false)
    expect(result.blocks[0]).toEqual({ type: 'text', content: 'Tuviste 1 post esta semana.' })
    expect(create).toHaveBeenCalledTimes(1)
    // first .from('insights') call is the maybeSingle() cache check, second is the insert
    expect(supabaseAdmin.builders.insights[1].insert).toHaveBeenCalledWith({ user_id: 'user-1', date: '2026-09-29', blocks: result.blocks })
  })
})
```

`getOrGenerateInsight` calls `.from('insights')` twice on a cache miss (once to check via `.maybeSingle()`, once to insert) — the `insights` fixture is an array of two entries consumed in that call order.

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run api/_lib/insights.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`api/_lib/insights.js`:
```js
import { getOverviewKpis, getActivitySeries } from './dataTools.js'

export async function getOrGenerateInsight({ userId, date, supabaseAdmin, openrouter, model }) {
  const { data: existing, error: existingErr } = await supabaseAdmin.from('insights')
    .select('blocks').eq('user_id', userId).eq('date', date).maybeSingle()
  if (existingErr) throw existingErr
  if (existing) return { blocks: existing.blocks, cached: true }

  const kpis = await getOverviewKpis(supabaseAdmin, userId, { period: '7d' })
  const series = await getActivitySeries(supabaseAdmin, userId, { period: '7d', granularity: 'day' })

  const completion = await openrouter.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: 'Redacta en 2-3 frases, en español, un resumen ejecutivo de estos KPIs semanales de LinkedIn. Solo el texto, sin markdown.' },
      { role: 'user', content: JSON.stringify(kpis) },
    ],
  })
  const summary = completion.choices[0].message.content || ''

  const blocks = [
    { type: 'text', content: summary },
    { type: 'kpi', label: 'Posts (7 días)', value: kpis.posts_count, delta: kpis.posts_change, format: 'number' },
    { type: 'kpi', label: 'Reacciones', value: kpis.reactions_total, delta: kpis.reactions_change, format: 'number' },
    { type: 'kpi', label: 'Comentarios', value: kpis.comments_count, delta: kpis.comments_change, format: 'number' },
    { type: 'chart', chartType: 'line', title: 'Actividad por día', data: series.series, xKey: 'day', yKeys: ['posts'] },
  ]

  const { error: insertErr } = await supabaseAdmin.from('insights').insert({ user_id: userId, date, blocks })
  if (insertErr) throw insertErr

  return { blocks, cached: false }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run api/_lib/insights.test.js`
Expected: PASS — 2 tests.

- [ ] **Step 5: Implement the thin Vercel handler**

`api/insights.js`:
```js
import { verifyRequestUser, UnauthorizedError } from './_lib/auth.js'
import { createSupabaseAdmin } from './_lib/supabaseAdmin.js'
import { createOpenRouterClient, getAssistantModel } from './_lib/openrouterClient.js'
import { getOrGenerateInsight } from './_lib/insights.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') { res.status(405).json({ error: 'Method not allowed' }); return }

  const supabaseAdmin = createSupabaseAdmin()
  let userId
  try {
    ;({ userId } = await verifyRequestUser(req, { supabaseAdmin }))
  } catch (err) {
    if (err instanceof UnauthorizedError) { res.status(401).json({ error: err.message }); return }
    throw err
  }

  const date = new Date().toISOString().slice(0, 10)
  try {
    const result = await getOrGenerateInsight({
      userId, date, supabaseAdmin,
      openrouter: createOpenRouterClient(), model: getAssistantModel(),
    })
    res.status(200).json(result)
  } catch (err) {
    res.status(500).json({ error: 'insights_failed', message: err.message })
  }
}
```

- [ ] **Step 6: Run the full suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add api/_lib/insights.js api/_lib/insights.test.js api/insights.js
git commit -m "feat(assistant): add GET /api/insights lazy daily cache"
```

---

### Task 15: Rate limiting

**Files:**
- Create: `api/_lib/rateLimit.js`
- Create: `api/_lib/rateLimit.test.js`
- Modify: `api/assistant.js`

**Interfaces:**
- Produces: `checkRateLimit(supabaseAdmin, userId) -> Promise<boolean>` (true = allowed).

- [ ] **Step 1: Write the failing test**

`api/_lib/rateLimit.test.js`:
```js
import { describe, it, expect } from 'vitest'
import { checkRateLimit } from './rateLimit.js'
import { fakeSupabase } from './testUtils/fakeSupabase.js'

describe('checkRateLimit', () => {
  it('allows the request when under the daily limit', async () => {
    const supabaseAdmin = fakeSupabase({ assistant_messages: { data: [], error: null, count: 10 } })
    expect(await checkRateLimit(supabaseAdmin, 'user-1')).toBe(true)
  })

  it('blocks the request at the daily limit', async () => {
    const supabaseAdmin = fakeSupabase({ assistant_messages: { data: [], error: null, count: 60 } })
    expect(await checkRateLimit(supabaseAdmin, 'user-1')).toBe(false)
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run api/_lib/rateLimit.test.js`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`api/_lib/rateLimit.js`:
```js
const DAILY_LIMIT = 60

export async function checkRateLimit(supabaseAdmin, userId) {
  const startOfDay = new Date()
  startOfDay.setUTCHours(0, 0, 0, 0)
  const { count, error } = await supabaseAdmin.from('assistant_messages')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('role', 'user').gte('created_at', startOfDay.toISOString())
  if (error) throw error
  return (count ?? 0) < DAILY_LIMIT
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run api/_lib/rateLimit.test.js`
Expected: PASS — 2 tests.

- [ ] **Step 5: Wire it into the handler**

In `api/assistant.js`, add the import:
```js
import { checkRateLimit } from './_lib/rateLimit.js'
```
and, right after the `messages` validation block, insert:
```js
  const allowed = await checkRateLimit(supabaseAdmin, userId)
  if (!allowed) { res.status(429).json({ error: 'rate_limited' }); return }
```

- [ ] **Step 6: Run the full suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add api/_lib/rateLimit.js api/_lib/rateLimit.test.js api/assistant.js
git commit -m "feat(assistant): add per-user daily rate limit"
```

---

### Task 16: Frontend block components + `MessageRenderer`

**Files:**
- Create: `src/components/assistant/blocks/TextBlock.jsx`
- Create: `src/components/assistant/blocks/KpiBlock.jsx`
- Create: `src/components/assistant/blocks/ChartBlock.jsx`
- Create: `src/components/assistant/blocks/TableBlock.jsx`
- Create: `src/components/assistant/MessageRenderer.jsx`
- Create: `src/components/assistant/MessageRenderer.test.jsx`

**Interfaces:**
- Consumes: `isValidBlock` from `../../lib/blocks.js`, `KpiCard` from `../ds/KpiCard.jsx`.
- Produces: `MessageRenderer({ blocks }) -> JSX`.

- [ ] **Step 1: Write the failing test**

`src/components/assistant/MessageRenderer.test.jsx`:
```jsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import MessageRenderer from './MessageRenderer'

describe('MessageRenderer', () => {
  it('renders a text block', () => {
    render(<MessageRenderer blocks={[{ type: 'text', content: 'Resumen de tu actividad' }]} />)
    expect(screen.getByText('Resumen de tu actividad')).toBeInTheDocument()
  })

  it('renders a kpi block via KpiCard', () => {
    render(<MessageRenderer blocks={[{ type: 'kpi', label: 'Posts', value: 42 }]} />)
    expect(screen.getByText('Posts')).toBeInTheDocument()
    expect(screen.getByText('42')).toBeInTheDocument()
  })

  it('renders a table block', () => {
    render(<MessageRenderer blocks={[{ type: 'table', columns: [{ key: 'name', label: 'Nombre' }], rows: [{ name: 'Acme' }] }]} />)
    expect(screen.getByText('Nombre')).toBeInTheDocument()
    expect(screen.getByText('Acme')).toBeInTheDocument()
  })

  it('silently drops an invalid block instead of crashing', () => {
    render(<MessageRenderer blocks={[{ type: 'video', url: 'x' }, { type: 'text', content: 'ok' }]} />)
    expect(screen.getByText('ok')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/components/assistant/MessageRenderer.test.jsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the block components**

`src/components/assistant/blocks/TextBlock.jsx`:
```jsx
export default function TextBlock({ block }) {
  return <p className="text-sm text-ink2 leading-relaxed">{block.content}</p>
}
```

`src/components/assistant/blocks/KpiBlock.jsx`:
```jsx
import KpiCard from '../../ds/KpiCard'

export default function KpiBlock({ block }) {
  const value = block.format === 'percent' ? `${block.value}%` : block.value
  return <KpiCard label={block.label} value={value} trend={block.delta} />
}
```

`src/components/assistant/blocks/ChartBlock.jsx`:
```jsx
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, AreaChart, Area,
  PieChart, Pie, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'

export default function ChartBlock({ block }) {
  const { chartType, title, data, xKey, yKeys } = block
  return (
    <div>
      <p className="text-xs text-mut mb-2">{title}</p>
      <div className="h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'line' ? (
            <LineChart data={data}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
              <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              {yKeys.map((k) => <Line key={k} type="monotone" dataKey={k} stroke="var(--acc)" />)}
            </LineChart>
          ) : chartType === 'area' ? (
            <AreaChart data={data}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
              <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              {yKeys.map((k) => <Area key={k} type="monotone" dataKey={k} stroke="var(--acc)" fill="var(--acc-soft)" />)}
            </AreaChart>
          ) : chartType === 'pie' ? (
            <PieChart>
              <Tooltip />
              <Pie data={data} dataKey={yKeys[0]} nameKey={xKey} outerRadius={80} fill="var(--acc)" />
            </PieChart>
          ) : (
            <BarChart data={data}>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
              <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              {yKeys.map((k) => <Bar key={k} dataKey={k} fill="var(--acc)" />)}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  )
}
```

`src/components/assistant/blocks/TableBlock.jsx`:
```jsx
export default function TableBlock({ block }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr>{block.columns.map((c) => <th key={c.key} className="text-left text-xs text-mut font-medium pb-2">{c.label}</th>)}</tr>
      </thead>
      <tbody>
        {block.rows.map((row, i) => (
          <tr key={i} className="border-t border-line">
            {block.columns.map((c) => <td key={c.key} className="py-2 text-ink2">{row[c.key]}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
```

`src/components/assistant/MessageRenderer.jsx`:
```jsx
import { isValidBlock } from '../../lib/blocks'
import TextBlock from './blocks/TextBlock'
import KpiBlock from './blocks/KpiBlock'
import ChartBlock from './blocks/ChartBlock'
import TableBlock from './blocks/TableBlock'

const COMPONENT_BY_TYPE = { text: TextBlock, kpi: KpiBlock, chart: ChartBlock, table: TableBlock }

export default function MessageRenderer({ blocks }) {
  return (
    <div className="space-y-3">
      {(blocks || []).filter(isValidBlock).map((block, i) => {
        const Component = COMPONENT_BY_TYPE[block.type]
        return <Component key={i} block={block} />
      })}
    </div>
  )
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/assistant/MessageRenderer.test.jsx`
Expected: PASS — 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/components/assistant/blocks src/components/assistant/MessageRenderer.jsx src/components/assistant/MessageRenderer.test.jsx
git commit -m "feat(assistant): add block components and MessageRenderer"
```

---

### Task 17: `useAssistant` hook

**Files:**
- Create: `src/components/assistant/useAssistant.js`
- Create: `src/components/assistant/useAssistant.test.jsx`

**Interfaces:**
- Consumes: `supabase` from `../../supabaseClient.js`.
- Produces: `useAssistant() -> { messages, send, sending, error }`.

- [ ] **Step 1: Write the failing test**

`src/components/assistant/useAssistant.test.jsx`:
```jsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useAssistant } from './useAssistant'

vi.mock('../../supabaseClient', () => ({
  supabase: { auth: { getSession: () => Promise.resolve({ data: { session: { access_token: 'tok' } } }) } },
}))

describe('useAssistant', () => {
  beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ conversationId: 'c1', blocks: [{ type: 'text', content: 'respuesta' }] }),
    })
  })

  it('appends the user message immediately, then the assistant blocks', async () => {
    const { result } = renderHook(() => useAssistant())

    await act(async () => { await result.current.send('hola') })

    await waitFor(() => expect(result.current.messages).toHaveLength(2))
    expect(result.current.messages[0]).toEqual({ role: 'user', content: 'hola' })
    expect(result.current.messages[1].blocks).toEqual([{ type: 'text', content: 'respuesta' }])
    expect(result.current.sending).toBe(false)
  })

  it('sets an error when the request fails', async () => {
    global.fetch.mockResolvedValueOnce({ ok: false, status: 500 })
    const { result } = renderHook(() => useAssistant())

    await act(async () => { await result.current.send('hola') })

    expect(result.current.error).toMatch('assistant_failed_500')
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/components/assistant/useAssistant.test.jsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`src/components/assistant/useAssistant.js`:
```js
import { useState, useCallback } from 'react'
import { supabase } from '../../supabaseClient'

export function useAssistant() {
  const [messages, setMessages] = useState([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [conversationId, setConversationId] = useState(null)

  const send = useCallback(async (text) => {
    setError(null)
    const userMessage = { role: 'user', content: text }
    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    setSending(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ messages: nextMessages, conversationId }),
      })
      if (!res.ok) throw new Error(`assistant_failed_${res.status}`)
      const data = await res.json()
      setConversationId(data.conversationId)
      setMessages((prev) => [...prev, { role: 'assistant', blocks: data.blocks }])
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }, [messages, conversationId])

  return { messages, send, sending, error }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/assistant/useAssistant.test.jsx`
Expected: PASS — 2 tests.

- [ ] **Step 5: Commit**

```bash
git add src/components/assistant/useAssistant.js src/components/assistant/useAssistant.test.jsx
git commit -m "feat(assistant): add useAssistant hook"
```

---

### Task 18: `AssistantWidget` — replaces the static demo

**Files:**
- Create: `src/components/assistant/ChatThread.jsx`
- Create: `src/components/assistant/AssistantWidget.jsx`
- Create: `src/components/assistant/AssistantWidget.test.jsx`
- Delete: `src/components/AiAssistant.jsx`
- Modify: `src/components/DashboardTab.jsx:12,774-775` (remove the old import and `<AiAssistant />` render)
- Modify: `src/components/Dashboard.jsx` (mount the widget globally)
- Modify: `src/i18n/locales/es.json`, `src/i18n/locales/en.json` (add `assistant.*` keys)

- [ ] **Step 1: Write the failing test**

`src/components/assistant/AssistantWidget.test.jsx`:
```jsx
import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18n from '../../i18n'
import AssistantWidget from './AssistantWidget'

function renderWidget() {
  return render(<I18nextProvider i18n={i18n}><AssistantWidget /></I18nextProvider>)
}

describe('AssistantWidget', () => {
  it('starts closed', () => {
    renderWidget()
    expect(screen.queryByPlaceholderText(i18n.t('assistant.placeholder'))).not.toBeInTheDocument()
  })

  it('opens the panel on toggle click', () => {
    renderWidget()
    fireEvent.click(screen.getByRole('button', { name: i18n.t('assistant.title') }))
    expect(screen.getByPlaceholderText(i18n.t('assistant.placeholder'))).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/components/assistant/AssistantWidget.test.jsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Add the i18n keys**

In `src/i18n/locales/es.json`, add a top-level key:
```json
"assistant": {
  "title": "Asistente IA",
  "placeholder": "Pregunta sobre tu actividad de LinkedIn…",
  "send": "Preguntar",
  "thinking": "Pensando…",
  "error": "Hubo un problema, intenta de nuevo."
}
```
In `src/i18n/locales/en.json`:
```json
"assistant": {
  "title": "AI Assistant",
  "placeholder": "Ask about your LinkedIn activity…",
  "send": "Ask",
  "thinking": "Thinking…",
  "error": "Something went wrong, try again."
}
```

- [ ] **Step 4: Implement the widget**

`src/components/assistant/ChatThread.jsx`:
```jsx
import MessageRenderer from './MessageRenderer'

export default function ChatThread({ messages }) {
  return (
    <div className="space-y-4 max-h-[360px] overflow-y-auto">
      {messages.map((m, i) => (
        <div key={i} className={m.role === 'user' ? 'text-sm text-ink font-medium' : ''}>
          {m.role === 'user' ? m.content : <MessageRenderer blocks={m.blocks} />}
        </div>
      ))}
    </div>
  )
}
```

`src/components/assistant/AssistantWidget.jsx`:
```jsx
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssistant } from './useAssistant'
import ChatThread from './ChatThread'

export default function AssistantWidget() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const { messages, send, sending, error } = useAssistant()

  const submit = (e) => {
    e.preventDefault()
    if (!input.trim() || sending) return
    send(input.trim())
    setInput('')
  }

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open && (
        <div className="mb-3 w-[360px] bg-panel border border-line rounded-tile shadow-tile p-4">
          <p className="text-sm font-semibold text-ink mb-3">{t('assistant.title')}</p>
          <ChatThread messages={messages} />
          {sending && <p className="text-xs text-mut mt-2">{t('assistant.thinking')}</p>}
          {error && <p className="text-xs text-bad mt-2">{t('assistant.error')}</p>}
          <form onSubmit={submit} className="flex gap-2 mt-3">
            <input
              value={input} onChange={(e) => setInput(e.target.value)}
              placeholder={t('assistant.placeholder')}
              className="flex-1 h-[36px] px-3 rounded-input border border-line bg-panel text-ink text-[13px]"
            />
            <button type="submit" className="px-3 py-1.5 rounded-btn bg-acc-fill text-white text-xs font-semibold">
              {t('assistant.send')}
            </button>
          </form>
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={t('assistant.title')}
        className="w-12 h-12 rounded-full bg-acc-fill text-white shadow-tile flex items-center justify-center"
      >
        AI
      </button>
    </div>
  )
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/components/assistant/AssistantWidget.test.jsx`
Expected: PASS — 2 tests.

- [ ] **Step 6: Remove the old demo and mount the widget globally**

Delete `src/components/AiAssistant.jsx`.

In `src/components/DashboardTab.jsx`, delete line 12 (`import AiAssistant from './AiAssistant';`) and lines 774-775 (the `{/* Asistente IA */}` comment and `<AiAssistant />` render).

In `src/components/Dashboard.jsx`, add the import:
```js
import AssistantWidget from './assistant/AssistantWidget';
```
and render `<AssistantWidget />` once, as a sibling of the outermost `<div className="flex min-h-screen bg-bg">` return value (so it floats above sidebar/content/drawer regardless of `activeTab`) — e.g. wrap the existing return in a fragment:
```jsx
return (
  <>
    <div className="flex min-h-screen bg-bg">
      {/* ...existing sidebar/content/footer unchanged... */}
    </div>
    <AssistantWidget />
  </>
);
```

- [ ] **Step 7: Run the full suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/components/assistant/ChatThread.jsx src/components/assistant/AssistantWidget.jsx src/components/assistant/AssistantWidget.test.jsx src/components/DashboardTab.jsx src/components/Dashboard.jsx src/i18n/locales/es.json src/i18n/locales/en.json
git rm src/components/AiAssistant.jsx
git commit -m "feat(assistant): replace static AiAssistant demo with real floating widget"
```

---

### Task 19: `InsightsTab` — new sidebar page

**Files:**
- Create: `src/components/InsightsTab.jsx`
- Create: `src/components/InsightsTab.test.jsx`
- Modify: `src/components/Dashboard.jsx` (add `insights` to `mainTabs`, render branch)
- Modify: `src/i18n/locales/es.json`, `src/i18n/locales/en.json` (add `nav.insights`)

- [ ] **Step 1: Write the failing test**

`src/components/InsightsTab.test.jsx`:
```jsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18n from '../i18n'
import InsightsTab from './InsightsTab'

vi.mock('../supabaseClient', () => ({
  supabase: { auth: { getSession: () => Promise.resolve({ data: { session: { access_token: 'tok' } } }) } },
}))

describe('InsightsTab', () => {
  beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ blocks: [{ type: 'text', content: 'Tu semana en resumen' }], cached: true }),
    })
  })

  it('fetches and renders the daily insight', async () => {
    render(<I18nextProvider i18n={i18n}><InsightsTab /></I18nextProvider>)
    await waitFor(() => expect(screen.getByText('Tu semana en resumen')).toBeInTheDocument())
    expect(global.fetch).toHaveBeenCalledWith('/api/insights', expect.objectContaining({
      headers: { Authorization: 'Bearer tok' },
    }))
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/components/InsightsTab.test.jsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Add the `nav.insights` i18n key**

In `src/i18n/locales/es.json`, inside `"nav"`, add: `"insights": "Insights"`.
In `src/i18n/locales/en.json`, inside `"nav"`, add: `"insights": "Insights"`.

- [ ] **Step 4: Implement**

`src/components/InsightsTab.jsx`:
```jsx
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '../supabaseClient'
import MessageRenderer from './assistant/MessageRenderer'

export default function InsightsTab() {
  const { t } = useTranslation()
  const [blocks, setBlocks] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/insights', { headers: { Authorization: `Bearer ${session.access_token}` } })
      if (!res.ok) { if (!cancelled) setError('insights_failed'); return }
      const data = await res.json()
      if (!cancelled) setBlocks(data.blocks)
    }
    load()
    return () => { cancelled = true }
  }, [])

  if (error) return <p className="text-sm text-bad">{t('assistant.error')}</p>
  if (!blocks) return <p className="text-sm text-mut">{t('common.loading', 'Cargando…')}</p>
  return <MessageRenderer blocks={blocks} />
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/components/InsightsTab.test.jsx`
Expected: PASS — 1 test.

- [ ] **Step 6: Wire it into `Dashboard.jsx`**

In `src/components/Dashboard.jsx`:
- Add `import InsightsTab from './InsightsTab';`.
- Add a new entry to `mainTabs` (after the `posts` entry):
```js
{ id: 'insights', labelKey: 'nav.insights', icon: (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/>
  </svg>
)},
```
- Add the render branch, inside the `<TopbarProvider>` block, alongside the existing `analytics`/`posts`/`config` branches:
```jsx
{activeTab === 'insights' && <InsightsTab />}
```

- [ ] **Step 7: Run the full suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/components/InsightsTab.jsx src/components/InsightsTab.test.jsx src/components/Dashboard.jsx src/i18n/locales/es.json src/i18n/locales/en.json
git commit -m "feat(assistant): add Insights sidebar tab"
```

---

### Task 20: Manual end-to-end verification (needs live credentials)

Not automatable today — `OPENROUTER_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are not provisioned yet (per the spec's own "Estado real del código"). Every task above is fully covered by Vitest without them. Once the credentials exist, run this checklist before considering Fase 1 done:

- [ ] **Step 1: Provision credentials**

Run the migration from Task 4 against the real Supabase project (if not already done). Fill in a local `.env` (gitignored) with real `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENROUTER_API_KEY`.

- [ ] **Step 2: Start both the SPA and the API locally**

```bash
npm run dev:api
```
(`vercel dev` serves both the static Vite build output and `/api/*` — confirm it picks up `.env`.)

- [ ] **Step 3: Log in and open the widget**

Log in as a real (or test) user, click the floating "AI" button, ask "¿Cuántos posts tuve esta semana?".
Expected: a `text` block with real numbers, matching what the Dashboard tab shows for the same period.

- [ ] **Step 4: Verify persistence**

In Supabase, check `assistant_conversations` has one new row for this user, and `assistant_messages` has the user turn + assistant turn, with `tools_used` populated with real `{tool, args, result}` entries.

- [ ] **Step 5: Verify the Insights tab and its cache**

Open the "Insights" sidebar tab. Expected: a summary + KPI cards + an activity chart. Reload the page — expected: the same content, and no new `openrouter.chat.completions.create` call (check server logs), confirming the `insights` table cache hit.

- [ ] **Step 6: Verify rate limiting**

Temporarily set `DAILY_LIMIT` in `api/_lib/rateLimit.js` to `1`, send two messages, confirm the second gets HTTP 429. Revert the temporary change.

- [ ] **Step 7: Verify multiuser isolation**

Log in as a second user with different data, ask the same question, confirm the numbers differ and no data from the first user leaks in.
