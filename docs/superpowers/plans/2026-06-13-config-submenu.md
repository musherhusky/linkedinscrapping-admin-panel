# Configuración Submenu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Empresas, Personas, Listas, Estadísticas and Logs out of the main sidebar and into a two-column submenu hosted inside "Configuración", leaving the main sidebar with Dashboard + Posts and (under SISTEMA) Configuración.

**Architecture:** A new `ConfigSection` component renders the image's pattern — a left secondary-nav card + a right content panel — and owns an internal `subTab` state. Each submenu item renders an existing screen component unchanged (the "Configuración" item renders the current `ConfigTab`). `Dashboard.jsx` trims its nav arrays to `[Dashboard, Posts]` + `[Configuración]` and delegates `activeTab === 'config'` to `ConfigSection`.

**Tech Stack:** React 18 + Vite, react-i18next, Tailwind. No test runner — this is pure navigation/markup, verified with `npm run build` + the preview server (no unit tests apply).

**Interpretation locked in (from clarification):**
- Structure follows the original text: the five screens move *into* Configuración; main menu = Dashboard + Posts.
- "Solo maquetar el patrón": build the left-nav + right-panel layout and reuse the existing screens as-is. Do **not** build the image's settings categories (Cuenta, Plan, Notificaciones, Seguridad, Integraciones) — the "Configuración" sub-item is the current settings screen.
- Out of scope: renaming to Pulse Clipping, sidebar count badges, sidebar collapse chevron.

---

## File Structure

| File | Responsibility | Action |
|---|---|---|
| `src/components/ConfigSection.jsx` | Two-column submenu hub: left nav card + right panel; owns `subTab` state; renders the 6 existing screens | Create |
| `src/components/Dashboard.jsx` | Trim nav arrays; render `ConfigSection` for `config`; drop the 5 relocated tab renders/imports | Modify |
| `src/i18n/locales/en.json` | Subtitle strings for the submenu items | Modify |
| `src/i18n/locales/es.json` | Same, Spanish | Modify |

The five screen components (`EmpresasTab`, `PersonasTab`, `ListasTab`, `StatsTab`, `LogsTab`) and `ConfigTab` are **not modified** — only their mounting location changes (their imports move from `Dashboard.jsx` into `ConfigSection.jsx`).

---

## Task 1: i18n subtitle strings for the submenu items

**Files:**
- Modify: `src/i18n/locales/en.json`
- Modify: `src/i18n/locales/es.json`

The submenu item **titles** reuse existing `nav.*` keys (`nav.config`, `nav.companies`, `nav.people`, `nav.lists`, `nav.stats`, `nav.logs`). This task only adds the short **subtitles** shown under each title (image style).

- [ ] **Step 1: Add a `configSection` block to en.json**

In `src/i18n/locales/en.json`, add a new top-level block immediately after the `"period"` block's closing `},` (before `"login"`):

```json
  "configSection": {
    "settingsSub": "Plan, delivery and sync",
    "companiesSub": "Monitored companies",
    "peopleSub": "Monitored people",
    "listsSub": "Tracking lists",
    "statsSub": "Metrics and summary",
    "logsSub": "Activity and errors"
  },
```

- [ ] **Step 2: Add the matching block to es.json**

In `src/i18n/locales/es.json`, add in the same position:

```json
  "configSection": {
    "settingsSub": "Plan, envíos y sincronización",
    "companiesSub": "Empresas monitorizadas",
    "peopleSub": "Personas monitorizadas",
    "listsSub": "Listas de seguimiento",
    "statsSub": "Métricas y resumen",
    "logsSub": "Actividad y errores"
  },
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
git commit -m "feat(i18n): add config submenu subtitle strings"
```

---

## Task 2: Create the ConfigSection hub component

**Files:**
- Create: `src/components/ConfigSection.jsx`

This component owns the submenu. It receives `userId`, `plan`, `timezone` and renders a left nav card + the selected screen on the right. The icons are copied from the existing tab definitions in `Dashboard.jsx` so the component is self-contained.

- [ ] **Step 1: Create `src/components/ConfigSection.jsx`**

```jsx
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ConfigTab from './ConfigTab';
import EmpresasTab from './EmpresasTab';
import PersonasTab from './PersonasTab';
import ListasTab from './ListasTab';
import StatsTab from './StatsTab';
import LogsTab from './LogsTab';

const GearIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
  </svg>
);
const CompanyIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0H5m14 0h2M5 21H3M9 7h1m-1 4h1m4-4h1m-1 4h1M9 21v-4a2 2 0 012-2h2a2 2 0 012 2v4"/>
  </svg>
);
const PeopleIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-5.916-3.51M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a4 4 0 015.916-3.51M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
  </svg>
);
const ListIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/>
  </svg>
);
const StatsIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
  </svg>
);
const LogsIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
  </svg>
);

export default function ConfigSection({ userId, plan, timezone }) {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState('settings');

  const items = [
    { id: 'settings', titleKey: 'nav.config',    subKey: 'configSection.settingsSub',  icon: GearIcon },
    { id: 'empresas', titleKey: 'nav.companies', subKey: 'configSection.companiesSub', icon: CompanyIcon },
    { id: 'personas', titleKey: 'nav.people',    subKey: 'configSection.peopleSub',    icon: PeopleIcon },
    { id: 'listas',   titleKey: 'nav.lists',     subKey: 'configSection.listsSub',     icon: ListIcon },
    { id: 'stats',    titleKey: 'nav.stats',     subKey: 'configSection.statsSub',     icon: StatsIcon },
    { id: 'logs',     titleKey: 'nav.logs',      subKey: 'configSection.logsSub',      icon: LogsIcon },
  ];

  const renderPanel = () => {
    switch (subTab) {
      case 'empresas': return <EmpresasTab userId={userId} plan={plan} />;
      case 'personas': return <PersonasTab userId={userId} plan={plan} />;
      case 'listas':   return <ListasTab   userId={userId} />;
      case 'stats':    return <StatsTab    userId={userId} />;
      case 'logs':     return <LogsTab     userId={userId} />;
      case 'settings':
      default:         return <ConfigTab   userId={userId} plan={plan} timezone={timezone} />;
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-5">
      <aside className="lg:w-64 lg:shrink-0">
        <nav className="bg-white rounded-lg border border-gray-200 p-1.5 lg:sticky lg:top-4 space-y-0.5">
          {items.map((item) => {
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSubTab(item.id)}
                className={`w-full flex items-start gap-2.5 px-3 py-2.5 rounded-md text-left transition-colors ${
                  active ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <span className={`mt-0.5 ${active ? 'text-blue-600' : 'text-gray-400'}`}>{item.icon}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-tight">{t(item.titleKey)}</span>
                  <span className={`block text-xs leading-tight mt-0.5 ${active ? 'text-blue-500' : 'text-gray-400'}`}>
                    {t(item.subKey)}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="flex-1 min-w-0">
        {renderPanel()}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify the build compiles**

Run:
```bash
npm run build
```
Expected: build succeeds (`✓ built in …`), no errors. (Not yet wired into Dashboard; this only confirms it parses and its imports resolve.)

- [ ] **Step 3: Commit**

```bash
git add src/components/ConfigSection.jsx
git commit -m "feat: add ConfigSection submenu hub (left nav + right panel)"
```

---

## Task 3: Rewire Dashboard nav to host the submenu

**Files:**
- Modify: `src/components/Dashboard.jsx`

Reference points in the current file:
- Imports (lines 5-13): `EmpresasTab`, `PersonasTab`, `ConfigTab`, `StatsTab`, `LogsTab`, `PostsTab`, `ListasTab`, `DashboardTab`, `LanguageSelector`.
- `mainTabs` array (lines 29-60): analytics, posts, empresas, personas, listas, stats.
- `systemTabs` array (lines 62-73): config, logs.
- Content render switch (lines 220-227).

- [ ] **Step 1: Replace the screen imports**

In `src/components/Dashboard.jsx`, replace these import lines:

```jsx
import EmpresasTab from './EmpresasTab';
import PersonasTab from './PersonasTab';
import ConfigTab from './ConfigTab';
import StatsTab from './StatsTab';
import LogsTab from './LogsTab';
import PostsTab from './PostsTab';
import ListasTab from './ListasTab';
import DashboardTab from './DashboardTab';
import LanguageSelector from './LanguageSelector';
```

with:

```jsx
import PostsTab from './PostsTab';
import DashboardTab from './DashboardTab';
import ConfigSection from './ConfigSection';
import LanguageSelector from './LanguageSelector';
```

- [ ] **Step 2: Trim `mainTabs` to Dashboard + Posts**

Replace the entire `mainTabs` array (lines 29-60) with just the analytics and posts entries:

```jsx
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
```

- [ ] **Step 2b: Trim `systemTabs` to Configuración only**

Replace the entire `systemTabs` array (lines 62-73) with:

```jsx
const systemTabs = [
  { id: 'config', labelKey: 'nav.config', icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
    </svg>
  )},
];
```

- [ ] **Step 3: Replace the content render switch**

Replace the `<main>` render block (lines 220-227):

```jsx
          {activeTab === 'analytics' && <DashboardTab userId={session.user.id} />}
          {activeTab === 'posts'    && <PostsTab    userId={session.user.id} />}
          {activeTab === 'empresas' && <EmpresasTab userId={session.user.id} plan={plan} />}
          {activeTab === 'personas' && <PersonasTab userId={session.user.id} plan={plan} />}
          {activeTab === 'config'   && <ConfigTab   userId={session.user.id} plan={plan} timezone={timezone} />}
          {activeTab === 'listas'   && <ListasTab   userId={session.user.id} />}
          {activeTab === 'stats'    && <StatsTab     userId={session.user.id} />}
          {activeTab === 'logs'     && <LogsTab      userId={session.user.id} />}
```

with:

```jsx
          {activeTab === 'analytics' && <DashboardTab userId={session.user.id} />}
          {activeTab === 'posts'    && <PostsTab    userId={session.user.id} />}
          {activeTab === 'config'   && <ConfigSection userId={session.user.id} plan={plan} timezone={timezone} />}
```

- [ ] **Step 4: Verify build + no dangling references**

Run:
```bash
npm run build
```
Expected: build succeeds, no errors.

Then confirm the relocated tabs are no longer referenced directly in Dashboard.jsx:
```bash
grep -nE "EmpresasTab|PersonasTab|ListasTab|StatsTab|LogsTab|ConfigTab\b" src/components/Dashboard.jsx || echo "no direct references"
```
Expected: `no direct references` (only `ConfigSection` should remain).

- [ ] **Step 5: Verify in the running preview**

Start/reuse the dev server and check:
- `preview_console_logs` level `error` → expect none.
- If login is available: confirm the sidebar now shows only Dashboard, Posts and (under SISTEMA) Configuración; clicking Configuración shows the left submenu card with the six items and the settings screen on the right; clicking Empresas/Personas/Listas/Estadísticas/Logs swaps the right panel. If login is unavailable, state that and rely on the green build + clean console.

- [ ] **Step 6: Commit**

```bash
git add src/components/Dashboard.jsx
git commit -m "feat: move companies/people/lists/stats/logs into Configuración submenu"
```

---

## Task 4: Final verification + push

**Files:** none (verification only)

- [ ] **Step 1: Full build + i18n key sanity**

Run:
```bash
npm run build \
  && node -e 'const en=require("./src/i18n/locales/en.json"),es=require("./src/i18n/locales/es.json");for(const k of ["configSection.settingsSub","configSection.companiesSub","configSection.peopleSub","configSection.listsSub","configSection.statsSub","configSection.logsSub"]){const g=(o)=>k.split(".").reduce((a,p)=>a&&a[p],o);if(g(en)===undefined||g(es)===undefined)throw new Error("missing "+k)}console.log("i18n keys OK")'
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
- Main menu reduced to Dashboard + Posts → Task 3 step 2 (`mainTabs`).
- Configuración stays under SISTEMA → Task 3 step 2b (`systemTabs` keeps `config`).
- Empresas/Personas/Listas/Estadísticas/Logs moved into Configuración submenu → Task 2 (`items` array + `renderPanel`) and Task 3 step 3 (delegates to `ConfigSection`).
- Image's left-nav + right-panel pattern → Task 2 component layout (left `nav` card with icon/title/subtitle, right panel).
- "Solo maquetar el patrón" / reuse existing screens → Task 2 `renderPanel` mounts the existing components unchanged; "Configuración" item = current `ConfigTab`.
- Extras (rename, badges, collapse) intentionally excluded → not present in any task.

**2. Placeholder scan** — every code step contains full code; verification steps have exact commands and expected output. No TBD/"handle later".

**3. Type/name consistency**
- `ConfigSection({ userId, plan, timezone })` defined in Task 2 and called with exactly those props in Task 3 step 3.
- `subTab` ids (`settings`/`empresas`/`personas`/`listas`/`stats`/`logs`) are consistent between the `items` array and the `renderPanel` switch in Task 2.
- Subtitle keys created in Task 1 (`configSection.*Sub`) match the `subKey` values used in Task 2's `items` array.
- Title keys (`nav.config`/`nav.companies`/`nav.people`/`nav.lists`/`nav.stats`/`nav.logs`) already exist in both locale files (verified present in the current repo).

**Known scope limits (YAGNI):**
- The submenu's `subTab` resets to `settings` whenever the user leaves and re-enters Configuración (no deep-linking / persistence) — acceptable and unspecified.
- Each existing screen keeps its own internal `PageHeader`; no extra hub-level header is added, so the right panel reads exactly like today's full-page screens.
- Mobile: the left nav card stacks above the panel (responsive `flex-col lg:flex-row`); no separate mobile treatment beyond stacking.
