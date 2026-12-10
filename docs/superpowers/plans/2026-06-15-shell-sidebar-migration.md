# Shell: Sidebar Migration to Design System (+ collapsible) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the app shell's **Sidebar** to the Pulse Clipping design system — token colours/fonts, the handoff's nav-item states, a token-styled logo/user/plan badge, and a **collapsible** sidebar (236px ↔ 70px) persisted in `localStorage`. Also retone the mobile top bar, the app background, and the footer to tokens. All in `src/components/Dashboard.jsx`; no other screen changes.

**Architecture:** Rewrite `Dashboard.jsx` using the design tokens (`bg-panel`, `border-line`, `text-ink/ink2/mut`, `text-acc`/`acc-deep`, `rounded-nav`, etc.) and the `ds` primitives (`Caps`, `Badge`). Add a `collapsed` state (init from `localStorage['pc-nav-min']`, toggled by a collapse button, persisted). On desktop the sidebar animates width and shows icons-only when collapsed; the mobile drawer always renders expanded (no collapse). Functionality is preserved exactly: nav (main + system), language selector, logout, mobile drawer, content routing, footer.

**Tech Stack:** React 18 + Vite + Tailwind (design tokens from the foundation phase), react-i18next. No test runner — verified with `npm run build` + preview (note: the shell only renders when authenticated, so a `show_widget` mock + build/console are the practical checks without credentials).

**Scope (this phase):** Sidebar only (+ mobile top bar / bg / footer retone). NOT in scope: the full handoff Topbar (global search, "EN VIVO" indicator, secondary tabs, relocating per-screen titles) and the bento dashboard / posts / config layouts — those are later phases. The brand stays "BusinessClipping" (no rename — that was previously deemed out of scope).

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/components/Dashboard.jsx` | Token-styled, collapsible sidebar + retoned shell | Modify (full rewrite) |

The `ds` primitives (`Caps`, `Badge`) already exist; `LanguageSelector`, screens, and `usePlan` are unchanged.

---

## Task 1: Rewrite the shell (Dashboard.jsx)

**Files:**
- Modify: `src/components/Dashboard.jsx`

- [ ] **Step 1: Replace the ENTIRE contents of `src/components/Dashboard.jsx` with:**

```jsx
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import { usePlan } from '../hooks/usePlan';
import PostsTab from './PostsTab';
import DashboardTab from './DashboardTab';
import ConfigSection from './ConfigSection';
import LanguageSelector from './LanguageSelector';
import { Caps, Badge } from './ds';

function Logo({ collapsed = false }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <span className="shrink-0 w-9 h-9 rounded-[11px] bg-acc-fill text-white font-bold text-sm flex items-center justify-center">B</span>
      {!collapsed && <span className="font-semibold text-ink text-sm tracking-tight truncate">BusinessClipping</span>}
    </div>
  );
}

const mainTabs = [
  { id: 'analytics', labelKey: 'nav.dashboard', icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v2a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10-3a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1v-7z"/>
    </svg>
  )},
  { id: 'posts',    labelKey: 'nav.posts',     icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10l6 6v8a2 2 0 01-2 2z"/><path strokeLinecap="round" strokeLinejoin="round" d="M17 20v-8H7v8M7 4v4h8"/>
    </svg>
  )},
];

const systemTabs = [
  { id: 'config', labelKey: 'nav.config', icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
    </svg>
  )},
];

const PLAN_LABEL = { free: 'Free', basic: 'Basic', pro: 'Pro', corporate: 'Corporate' };

function NavItem({ tab, active, collapsed, onClick }) {
  const { t } = useTranslation();
  const label = t(tab.labelKey);
  return (
    <button
      onClick={() => onClick(tab.id)}
      title={collapsed ? label : undefined}
      className={`w-full flex items-center gap-2.5 px-[11px] py-[9px] rounded-nav text-[13px] border transition-colors ${collapsed ? 'justify-center' : ''} ${
        active
          ? 'bg-[color-mix(in_srgb,var(--acc-soft)_55%,transparent)] text-acc-deep font-semibold border-[color-mix(in_srgb,var(--acc)_30%,transparent)]'
          : 'text-ink2 border-transparent hover:bg-panel2 hover:text-ink'
      }`}
    >
      <span className={active ? 'text-acc' : 'text-mut'}>{tab.icon}</span>
      {!collapsed && <span className="truncate">{label}</span>}
    </button>
  );
}

function Sidebar({ activeTab, onTabChange, email, onLogout, plan, collapsed, onToggleCollapse, showCollapse = true }) {
  const { t } = useTranslation();
  return (
    <aside className={`shrink-0 bg-panel border-r border-line flex flex-col h-screen sticky top-0 transition-[width] duration-150 ${collapsed ? 'w-[70px]' : 'w-[236px]'}`}>
      {/* Logo + collapse toggle */}
      <div className={`px-3 py-4 border-b border-line flex items-center gap-2 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        <Logo collapsed={collapsed} />
        {showCollapse && !collapsed && (
          <button onClick={onToggleCollapse} aria-label="Collapse sidebar"
            className="shrink-0 w-6 h-6 rounded-[7px] flex items-center justify-center text-mut hover:bg-panel2 hover:text-ink transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7"/></svg>
          </button>
        )}
      </div>
      {showCollapse && collapsed && (
        <button onClick={onToggleCollapse} aria-label="Expand sidebar"
          className="mx-auto mt-2 w-6 h-6 rounded-[7px] flex items-center justify-center text-mut hover:bg-panel2 hover:text-ink transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7"/></svg>
        </button>
      )}

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {mainTabs.map((tab) => (
          <NavItem key={tab.id} tab={tab} active={activeTab === tab.id} collapsed={collapsed} onClick={onTabChange} />
        ))}
        <div className="pt-4 mt-2 border-t border-line">
          {!collapsed && <Caps className="px-3 mb-1.5 block">{t('nav.system')}</Caps>}
          {systemTabs.map((tab) => (
            <NavItem key={tab.id} tab={tab} active={activeTab === tab.id} collapsed={collapsed} onClick={onTabChange} />
          ))}
        </div>
      </nav>

      {/* User footer */}
      <div className="px-3 py-4 border-t border-line">
        {!collapsed && (
          <>
            <div className="px-3 py-2 mb-1">
              <p className="text-xs text-mut truncate">{email}</p>
              {plan && (
                <Badge className="mt-1">
                  {PLAN_LABEL[plan.plan_id] || plan.plan_id}
                  {plan.status === 'trialing' && ' · Trial'}
                  {plan.status === 'past_due' && ' · ⚠️'}
                </Badge>
              )}
            </div>
            <div className="px-3 mb-2"><LanguageSelector /></div>
          </>
        )}
        <button
          onClick={onLogout}
          title={collapsed ? t('nav.logout') : undefined}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-nav text-[13px] text-bad hover:bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] transition-colors ${collapsed ? 'justify-center' : ''}`}
        >
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
          </svg>
          {!collapsed && t('nav.logout')}
        </button>
      </div>
    </aside>
  );
}

export default function Dashboard({ session, timezone }) {
  const [activeTab, setActiveTab] = useState('analytics');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('pc-nav-min') === '1'; }
    catch { return false; }
  });
  const { plan } = usePlan(session.user.id);
  const { t } = useTranslation();

  const handleLogout = async () => await supabase.auth.signOut();
  const allTabs = [...mainTabs, ...systemTabs];
  const activeTabDef = allTabs.find((tab) => tab.id === activeTab);
  const activeLabel = activeTabDef ? t(activeTabDef.labelKey) : '';

  const toggleCollapse = () => {
    setCollapsed((c) => {
      const next = !c;
      try { localStorage.setItem('pc-nav-min', next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  };

  const handleTabChange = (id) => {
    setActiveTab(id);
    setDrawerOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-bg">

      {/* Sidebar — desktop */}
      <div className="hidden md:flex">
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          email={session.user.email}
          onLogout={handleLogout}
          plan={plan}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
        />
      </div>

      {/* Drawer — mobile (always expanded, no collapse) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 shadow-xl">
            <Sidebar
              activeTab={activeTab}
              onTabChange={handleTabChange}
              email={session.user.email}
              onLogout={handleLogout}
              plan={plan}
              collapsed={false}
              onToggleCollapse={() => {}}
              showCollapse={false}
            />
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top bar — mobile */}
        <header className="md:hidden sticky top-0 z-10 bg-panel border-b border-line px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => setDrawerOpen(true)}
            className="p-1.5 rounded-md text-ink2 hover:bg-panel2 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
            </svg>
          </button>
          <Logo />
          <span className="ml-auto text-sm font-medium text-ink2">{activeLabel}</span>
        </header>

        {/* Content */}
        <main className="flex-1 px-4 md:px-8 py-6 md:pt-8">
          {activeTab === 'analytics' && <DashboardTab userId={session.user.id} />}
          {activeTab === 'posts'    && <PostsTab    userId={session.user.id} />}
          {activeTab === 'config'   && <ConfigSection userId={session.user.id} plan={plan} timezone={timezone} />}
        </main>

        {/* Footer */}
        <footer className="px-8 py-4 border-t border-line">
          <p className="text-xs text-mut">{t('common.copyright')}</p>
        </footer>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify build**

Run:
```bash
npm run build
```
Expected: build succeeds, no errors (confirms the token utilities + arbitrary `color-mix` classes compile).

- [ ] **Step 3: Verify no stray legacy classes remain in the shell**

Run:
```bash
grep -nE "gray-[0-9]|blue-[0-9]|bg-white|border-gray|text-red-5" src/components/Dashboard.jsx || echo "no legacy palette classes"
```
Expected: `no legacy palette classes` (the shell is fully tokenized; `bg-black/30` on the drawer scrim is intentional and not matched here).

- [ ] **Step 4: Commit**

```bash
git add src/components/Dashboard.jsx
git commit -m "feat(ds): migrate shell sidebar to design tokens + collapsible nav"
```

---

## Task 2: Verify + push

**Files:** none (verification only)

- [ ] **Step 1: Build**

Run:
```bash
npm run build
```
Expected: build succeeds.

- [ ] **Step 2: Preview check**

Start/reuse the dev server. `preview_console_logs` level `error` → only the pre-existing Supabase auth-refresh noise, nothing from this change. The shell only renders when authenticated; if login is unavailable, note that and rely on the green build + clean console (the maintainer can verify the collapse toggle + persistence — `localStorage['pc-nav-min']` — once logged in).

- [ ] **Step 3: Push**

```bash
git push origin v2
```
Expected: push succeeds to `v2`.

---

## Self-Review

**1. Spec coverage**
- Sidebar tokenized (panel bg, line borders, ink/mut text, acc states) → new `Sidebar`/`NavItem`/`Logo`.
- Handoff nav-item states (active = acc-soft 55% bg + acc-deep text + acc 30% border + acc icon; hover = panel2/ink) → `NavItem`.
- Collapsible 236↔70 with persistence → `collapsed` state + `localStorage['pc-nav-min']` + `toggleCollapse` + width transition + icon-only mode + chevron toggle.
- Token-styled logo badge, "Sistema" caps (`Caps`), plan badge (`Badge`), logout red hover → footer/header sections.
- Mobile drawer preserved (always expanded, `showCollapse={false}`); bg/topbar/footer retoned to tokens.

**2. Placeholder scan** — full file provided; verification has exact commands + expected output.

**3. Type/name consistency**
- `Sidebar` props `collapsed`, `onToggleCollapse`, `showCollapse` are passed from `Dashboard` (desktop: real values; mobile: `false`/noop/`false`).
- `NavItem` takes `collapsed`; `Logo` takes `collapsed`.
- Token utilities used (`bg-panel`, `border-line`, `text-ink/ink2/mut`, `text-acc/acc-deep`, `bg-acc-fill`, `rounded-nav`, `rounded-[11px]/[7px]`, `bg-bg`) all exist from the foundation phase; `Caps`/`Badge` imported from `./ds`.
- Routing (`analytics`/`posts`/`config`), `usePlan`, `LanguageSelector`, `activeLabel`, and props to screens are unchanged.

**Known scope limits (YAGNI):**
- Full handoff Topbar (global search, EN VIVO indicator, secondary tabs, moving per-screen titles into the bar) is a separate later phase — it interacts with the per-screen `PageHeader`/actions (theme toggle, refresh, period buttons) and needs its own decisions.
- No sidebar count badges and no user avatar circle (both optional handoff extras) — can be added later.
- Brand remains "BusinessClipping" (rename to Pulse Clipping was previously out of scope).
- Collapse state is per-browser (`localStorage`), desktop-only; the mobile drawer is always full width.
