# i18n Multilanguage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add multilanguage support to the BusinessClipping admin panel, with English as the default language and Spanish as a second option, plus a language selector in the sidebar.

**Architecture:** Use `i18next` + `react-i18next` with `i18next-browser-languagedetector`. All UI strings are extracted to `en.json` (default) and `es.json` locale files. A `LanguageSelector` component is added to the Dashboard sidebar footer. Each component uses the `useTranslation` hook to replace hardcoded strings with `t('key')` calls.

**Tech Stack:** i18next 23+, react-i18next 14+, i18next-browser-languagedetector 7+, React 18, Vite

---

## File Map

| Action  | File |
|---------|------|
| Create  | `src/i18n/index.js` — i18next config and init |
| Create  | `src/i18n/locales/en.json` — English strings (default) |
| Create  | `src/i18n/locales/es.json` — Spanish strings |
| Create  | `src/components/LanguageSelector.jsx` — dropdown in sidebar |
| Modify  | `src/main.jsx` — import `./i18n/index.js` before rendering |
| Modify  | `src/components/Dashboard.jsx` — add LanguageSelector, translate nav labels |
| Modify  | `src/components/Login.jsx` — translate form strings |
| Modify  | `src/components/Signup.jsx` — translate form strings |
| Modify  | `src/components/DashboardTab.jsx` — translate all analytics labels |
| Modify  | `src/components/PostsTab.jsx` — translate labels, reaction names |
| Modify  | `src/components/EmpresasTab.jsx` — translate labels |
| Modify  | `src/components/PersonasTab.jsx` — translate labels |
| Modify  | `src/components/ListasTab.jsx` — translate labels |
| Modify  | `src/components/ConfigTab.jsx` — translate labels |
| Modify  | `src/components/StatsTab.jsx` — translate labels |
| Modify  | `src/components/LogsTab.jsx` — translate labels |

---

### Task 1: Install i18n dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install packages**

```bash
cd /Users/imanolyudego/Development/linkedinscrapping-admin-panel
npm install i18next react-i18next i18next-browser-languagedetector
```

Expected output: added 3 packages (or similar), no errors.

- [ ] **Step 2: Verify installation**

```bash
node -e "require('./node_modules/i18next/package.json')" && echo "OK"
```

Expected: `OK`

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add i18next dependencies"
```

---

### Task 2: Create i18n config and locale files

**Files:**
- Create: `src/i18n/index.js`
- Create: `src/i18n/locales/en.json`
- Create: `src/i18n/locales/es.json`

- [ ] **Step 1: Create `src/i18n/index.js`**

```js
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from './locales/en.json';
import es from './locales/es.json';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en }, es: { translation: es } },
    fallbackLng: 'en',
    defaultNS: 'translation',
    detection: { order: ['localStorage', 'navigator'], caches: ['localStorage'] },
    interpolation: { escapeValue: false },
  });

export default i18n;
```

- [ ] **Step 2: Create `src/i18n/locales/en.json`**

```json
{
  "nav": {
    "dashboard": "Dashboard",
    "posts": "Posts",
    "companies": "Companies",
    "people": "People",
    "lists": "Lists",
    "stats": "Stats",
    "config": "Configuration",
    "logs": "Logs",
    "system": "System",
    "logout": "Sign out"
  },
  "login": {
    "title": "Sign in",
    "subtitle": "Enter your credentials to access",
    "email": "Email",
    "password": "Password",
    "submit": "Sign in",
    "loading": "Loading...",
    "noAccount": "Don't have an account?",
    "signup": "Sign up",
    "tagline": "Monitor LinkedIn posts from companies and people",
    "taglineSubtitle": "Extract, filter and publish LinkedIn content automatically on your platform."
  },
  "signup": {
    "title": "Create account",
    "subtitle": "Start your free trial today",
    "email": "Email",
    "password": "Password",
    "submit": "Create account",
    "loading": "Creating account...",
    "hasAccount": "Already have an account?",
    "signin": "Sign in"
  },
  "dashboard": {
    "period": {
      "label": "Period",
      "7d": "7 days",
      "14d": "14 days",
      "30d": "30 days",
      "90d": "90 days"
    },
    "filters": {
      "authors": "Authors",
      "lists": "Lists",
      "allAuthors": "All authors",
      "allLists": "All lists",
      "search": "Search..."
    },
    "kpis": {
      "posts": "Posts",
      "reactions": "Reactions",
      "comments": "Comments",
      "shares": "Shares"
    },
    "chart": {
      "title": "Weekly Activity",
      "posts": "Posts",
      "reactions": "Reactions"
    },
    "trending": {
      "title": "Trending Topics"
    },
    "topAuthors": {
      "title": "Top Authors"
    },
    "featured": {
      "title": "Featured Posts",
      "viewPost": "View post",
      "reactions": "reactions",
      "comments": "comments",
      "shares": "shares"
    },
    "loading": "Loading dashboard...",
    "noData": "No data for this period",
    "vsLastPeriod": "vs last period"
  },
  "posts": {
    "title": "Posts",
    "search": "Search posts...",
    "noResults": "No posts found",
    "loading": "Loading posts...",
    "reactions": {
      "LIKE": "Like",
      "PRAISE": "Applause",
      "EMPATHY": "Love",
      "INTEREST": "Curious",
      "ENTERTAINMENT": "Funny",
      "APPRECIATION": "Support"
    },
    "viewOnLinkedIn": "View on LinkedIn"
  },
  "companies": {
    "title": "Companies",
    "add": "Add company",
    "noResults": "No companies found",
    "loading": "Loading...",
    "urlPlaceholder": "LinkedIn URL",
    "save": "Save",
    "cancel": "Cancel",
    "delete": "Delete",
    "confirmDelete": "Delete this company?"
  },
  "people": {
    "title": "People",
    "add": "Add person",
    "noResults": "No people found",
    "loading": "Loading...",
    "urlPlaceholder": "LinkedIn URL",
    "save": "Save",
    "cancel": "Cancel",
    "delete": "Delete",
    "confirmDelete": "Delete this person?"
  },
  "lists": {
    "title": "Lists",
    "add": "New list",
    "noResults": "No lists found",
    "loading": "Loading...",
    "name": "Name",
    "save": "Save",
    "cancel": "Cancel",
    "delete": "Delete",
    "confirmDelete": "Delete this list?"
  },
  "config": {
    "title": "Configuration",
    "save": "Save",
    "saved": "Saved",
    "loading": "Loading...",
    "syncHour": "Sync hour",
    "timezone": "Timezone",
    "plan": "Plan"
  },
  "stats": {
    "title": "Stats",
    "loading": "Loading..."
  },
  "logs": {
    "title": "Logs",
    "loading": "Loading...",
    "noResults": "No logs found"
  },
  "common": {
    "loading": "Loading...",
    "error": "An error occurred",
    "save": "Save",
    "cancel": "Cancel",
    "delete": "Delete",
    "confirm": "Confirm",
    "search": "Search...",
    "noResults": "No results",
    "copyright": "© 2026 BusinessClipping. All rights reserved."
  },
  "language": {
    "label": "Language",
    "en": "English",
    "es": "Español"
  }
}
```

- [ ] **Step 3: Create `src/i18n/locales/es.json`**

```json
{
  "nav": {
    "dashboard": "Dashboard",
    "posts": "Posts",
    "companies": "Empresas",
    "people": "Personas",
    "lists": "Listas",
    "stats": "Estadísticas",
    "config": "Configuración",
    "logs": "Logs",
    "system": "Sistema",
    "logout": "Cerrar sesión"
  },
  "login": {
    "title": "Iniciar sesión",
    "subtitle": "Introduce tus credenciales para acceder",
    "email": "Email",
    "password": "Contraseña",
    "submit": "Iniciar sesión",
    "loading": "Cargando...",
    "noAccount": "¿No tienes cuenta?",
    "signup": "Regístrate",
    "tagline": "Monitoriza posts de LinkedIn de empresas y personas",
    "taglineSubtitle": "Extrae, filtra y publica contenido de LinkedIn de forma automática en tu plataforma."
  },
  "signup": {
    "title": "Crear cuenta",
    "subtitle": "Empieza tu prueba gratuita hoy",
    "email": "Email",
    "password": "Contraseña",
    "submit": "Crear cuenta",
    "loading": "Creando cuenta...",
    "hasAccount": "¿Ya tienes cuenta?",
    "signin": "Iniciar sesión"
  },
  "dashboard": {
    "period": {
      "label": "Período",
      "7d": "7 días",
      "14d": "14 días",
      "30d": "30 días",
      "90d": "90 días"
    },
    "filters": {
      "authors": "Autores",
      "lists": "Listas",
      "allAuthors": "Todos los autores",
      "allLists": "Todas las listas",
      "search": "Buscar..."
    },
    "kpis": {
      "posts": "Posts",
      "reactions": "Reacciones",
      "comments": "Comentarios",
      "shares": "Compartidos"
    },
    "chart": {
      "title": "Actividad Semanal",
      "posts": "Posts",
      "reactions": "Reacciones"
    },
    "trending": {
      "title": "Temas en Tendencia"
    },
    "topAuthors": {
      "title": "Top Autores"
    },
    "featured": {
      "title": "Posts Destacados",
      "viewPost": "Ver post",
      "reactions": "reacciones",
      "comments": "comentarios",
      "shares": "compartidos"
    },
    "loading": "Cargando dashboard...",
    "noData": "Sin datos para este período",
    "vsLastPeriod": "vs período anterior"
  },
  "posts": {
    "title": "Posts",
    "search": "Buscar posts...",
    "noResults": "No se encontraron posts",
    "loading": "Cargando posts...",
    "reactions": {
      "LIKE": "Me gusta",
      "PRAISE": "Aplauso",
      "EMPATHY": "Me encanta",
      "INTEREST": "Curioso",
      "ENTERTAINMENT": "Gracioso",
      "APPRECIATION": "Apoyo"
    },
    "viewOnLinkedIn": "Ver en LinkedIn"
  },
  "companies": {
    "title": "Empresas",
    "add": "Añadir empresa",
    "noResults": "No se encontraron empresas",
    "loading": "Cargando...",
    "urlPlaceholder": "URL de LinkedIn",
    "save": "Guardar",
    "cancel": "Cancelar",
    "delete": "Eliminar",
    "confirmDelete": "¿Eliminar esta empresa?"
  },
  "people": {
    "title": "Personas",
    "add": "Añadir persona",
    "noResults": "No se encontraron personas",
    "loading": "Cargando...",
    "urlPlaceholder": "URL de LinkedIn",
    "save": "Guardar",
    "cancel": "Cancelar",
    "delete": "Eliminar",
    "confirmDelete": "¿Eliminar esta persona?"
  },
  "lists": {
    "title": "Listas",
    "add": "Nueva lista",
    "noResults": "No se encontraron listas",
    "loading": "Cargando...",
    "name": "Nombre",
    "save": "Guardar",
    "cancel": "Cancelar",
    "delete": "Eliminar",
    "confirmDelete": "¿Eliminar esta lista?"
  },
  "config": {
    "title": "Configuración",
    "save": "Guardar",
    "saved": "Guardado",
    "loading": "Cargando...",
    "syncHour": "Hora de sincronización",
    "timezone": "Zona horaria",
    "plan": "Plan"
  },
  "stats": {
    "title": "Estadísticas",
    "loading": "Cargando..."
  },
  "logs": {
    "title": "Logs",
    "loading": "Cargando...",
    "noResults": "No se encontraron logs"
  },
  "common": {
    "loading": "Cargando...",
    "error": "Ha ocurrido un error",
    "save": "Guardar",
    "cancel": "Cancelar",
    "delete": "Eliminar",
    "confirm": "Confirmar",
    "search": "Buscar...",
    "noResults": "Sin resultados",
    "copyright": "© 2026 BusinessClipping. Todos los derechos reservados."
  },
  "language": {
    "label": "Idioma",
    "en": "English",
    "es": "Español"
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add src/i18n/
git commit -m "feat: add i18n config and en/es locale files"
```

---

### Task 3: Bootstrap i18n in the app entry point

**Files:**
- Modify: `src/main.jsx`

- [ ] **Step 1: Read current `src/main.jsx`**

```bash
cat src/main.jsx
```

- [ ] **Step 2: Add i18n import before ReactDOM render**

Add `import './i18n/index.js';` as the first import after React. Example:

```jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import './i18n/index.js';  // must come before App
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

- [ ] **Step 3: Run dev server to confirm no import errors**

```bash
npm run dev
```

Open http://localhost:5173 and check browser console for i18next errors. Expected: no errors, app renders normally.

- [ ] **Step 4: Commit**

```bash
git add src/main.jsx
git commit -m "feat: bootstrap i18next in app entry"
```

---

### Task 4: Create LanguageSelector component

**Files:**
- Create: `src/components/LanguageSelector.jsx`

- [ ] **Step 1: Create the component**

```jsx
import { useTranslation } from 'react-i18next';

export default function LanguageSelector() {
  const { i18n, t } = useTranslation();

  return (
    <div className="px-3 py-2">
      <p className="text-xs text-gray-400 mb-1.5">{t('language.label')}</p>
      <div className="flex gap-1.5">
        {['en', 'es'].map((lang) => (
          <button
            key={lang}
            onClick={() => i18n.changeLanguage(lang)}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors ${
              i18n.language === lang
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {t(`language.${lang}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/LanguageSelector.jsx
git commit -m "feat: add LanguageSelector component"
```

---

### Task 5: Translate Dashboard.jsx (sidebar nav + footer)

**Files:**
- Modify: `src/components/Dashboard.jsx`

- [ ] **Step 1: Add imports and update nav label strings**

At the top of `Dashboard.jsx`, add:
```js
import { useTranslation } from 'react-i18next';
import LanguageSelector from './LanguageSelector';
```

- [ ] **Step 2: Replace hardcoded `mainTabs` and `systemTabs` label strings**

The tab arrays currently use hardcoded Spanish. Change them to use a translation function. Since these arrays are module-level constants (not inside a component), move them into the `Dashboard` component or convert labels to keys that get translated in `NavItem`:

Replace the module-level tab arrays with key-based arrays:

```js
const mainTabs = [
  { id: 'analytics', labelKey: 'nav.dashboard',  icon: (...) },
  { id: 'posts',     labelKey: 'nav.posts',       icon: (...) },
  { id: 'empresas',  labelKey: 'nav.companies',   icon: (...) },
  { id: 'personas',  labelKey: 'nav.people',      icon: (...) },
  { id: 'listas',    labelKey: 'nav.lists',       icon: (...) },
  { id: 'stats',     labelKey: 'nav.stats',       icon: (...) },
];

const systemTabs = [
  { id: 'config', labelKey: 'nav.config', icon: (...) },
  { id: 'logs',   labelKey: 'nav.logs',   icon: (...) },
];
```

- [ ] **Step 3: Update `NavItem` to use `t(tab.labelKey)`**

```jsx
function NavItem({ tab, active, onClick }) {
  const { t } = useTranslation();
  return (
    <button
      onClick={() => onClick(tab.id)}
      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
        active
          ? 'bg-blue-50 text-blue-700 font-medium'
          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
      }`}
    >
      <span className={active ? 'text-blue-600' : 'text-gray-400'}>{tab.icon}</span>
      {t(tab.labelKey)}
    </button>
  );
}
```

- [ ] **Step 4: Update `Sidebar` — replace hardcoded strings, add LanguageSelector**

```jsx
function Sidebar({ activeTab, onTabChange, email, onLogout, plan }) {
  const { t } = useTranslation();
  return (
    <aside className="w-56 shrink-0 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0">
      <div className="px-4 py-5 border-b border-gray-100">
        <Logo />
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {mainTabs.map((tab) => (
          <NavItem key={tab.id} tab={tab} active={activeTab === tab.id} onClick={onTabChange} />
        ))}

        <div className="pt-4 mt-2 border-t border-gray-100">
          <p className="px-3 mb-1.5 text-xs font-medium text-gray-400 uppercase tracking-wider">
            {t('nav.system')}
          </p>
          {systemTabs.map((tab) => (
            <NavItem key={tab.id} tab={tab} active={activeTab === tab.id} onClick={onTabChange} />
          ))}
        </div>
      </nav>

      <div className="px-3 py-4 border-t border-gray-100">
        <LanguageSelector />
        <div className="px-3 py-2 mb-1">
          <p className="text-xs text-gray-500 truncate">{email}</p>
          {plan && (() => {
            const badge = PLAN_BADGE[plan.plan_id] || { label: plan.plan_id, color: 'bg-gray-100 text-gray-600' };
            return (
              <span className={`inline-block mt-1 text-xs font-medium px-2 py-0.5 rounded-full ${badge.color}`}>
                {badge.label}
                {plan.status === 'trialing' && ' · Trial'}
                {plan.status === 'past_due' && ' · ⚠️'}
              </span>
            );
          })()}
        </div>
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
          </svg>
          {t('nav.logout')}
        </button>
      </div>
    </aside>
  );
}
```

- [ ] **Step 5: Update mobile header active label lookup (uses `labelKey` now)**

In `Dashboard` component, update the `activeLabel` derivation:
```js
const { t } = useTranslation();
const allTabs = [...mainTabs, ...systemTabs];
const activeTab_ = allTabs.find(tab => tab.id === activeTab);
const activeLabel = activeTab_ ? t(activeTab_.labelKey) : '';
```

Also replace the footer copyright:
```jsx
<p className="text-xs text-gray-400">{t('common.copyright')}</p>
```

- [ ] **Step 6: Verify in browser**

```bash
npm run dev
```

Check that nav items render in English by default. Switch to Spanish via the language selector and confirm labels change.

- [ ] **Step 7: Commit**

```bash
git add src/components/Dashboard.jsx src/components/LanguageSelector.jsx
git commit -m "feat: translate Dashboard nav and add language selector"
```

---

### Task 6: Translate Login.jsx

**Files:**
- Modify: `src/components/Login.jsx`

- [ ] **Step 1: Add import and wrap strings**

Add at top: `import { useTranslation } from 'react-i18next';`

Inside the `Login` function add: `const { t } = useTranslation();`

Replace all hardcoded strings:

| Original | Replacement |
|----------|-------------|
| `Monitoriza posts de LinkedIn...` | `{t('login.tagline')}` |
| `Extrae, filtra y publica...` | `{t('login.taglineSubtitle')}` |
| `Iniciar sesión` (h1) | `{t('login.title')}` |
| `Introduce tus credenciales...` | `{t('login.subtitle')}` |
| `Email` (label) | `{t('login.email')}` |
| `Contraseña` (label) | `{t('login.password')}` |
| `Cargando...` | `{t('login.loading')}` |
| `Iniciar sesión` (button) | `{t('login.submit')}` |
| `¿No tienes cuenta?` | `{t('login.noAccount')}` |
| `Regístrate` | `{t('login.signup')}` |

- [ ] **Step 2: Commit**

```bash
git add src/components/Login.jsx
git commit -m "feat: translate Login component"
```

---

### Task 7: Translate Signup.jsx

**Files:**
- Modify: `src/components/Signup.jsx`

- [ ] **Step 1: Read current Signup.jsx**

```bash
cat src/components/Signup.jsx
```

- [ ] **Step 2: Add import and wrap strings**

Add at top: `import { useTranslation } from 'react-i18next';`

Inside component: `const { t } = useTranslation();`

Replace strings following the `signup.*` keys from the locale files. Common patterns:
- Title → `{t('signup.title')}`
- Email label → `{t('signup.email')}`
- Password label → `{t('signup.password')}`
- Submit button → `{t('signup.loading')}` when loading, `{t('signup.submit')}` otherwise
- "Already have an account?" → `{t('signup.hasAccount')}`
- "Sign in" link → `{t('signup.signin')}`

- [ ] **Step 3: Commit**

```bash
git add src/components/Signup.jsx
git commit -m "feat: translate Signup component"
```

---

### Task 8: Translate DashboardTab.jsx

**Files:**
- Modify: `src/components/DashboardTab.jsx`

- [ ] **Step 1: Add import at top of file**

```js
import { useTranslation } from 'react-i18next';
```

- [ ] **Step 2: Add `useTranslation` to each sub-component that renders strings**

For every function component inside `DashboardTab.jsx` that displays text (the main `DashboardTab`, `FilterDropdown`, `KpiCard`, `WeeklyChart`, `TrendingTopics`, `TopAuthors`, `FeaturedPosts`), add:

```js
const { t } = useTranslation();
```

- [ ] **Step 3: Replace hardcoded strings**

Key replacements (find by searching for Spanish text in the file):

| Original | Key |
|----------|-----|
| `"Período"` | `t('dashboard.period.label')` |
| `"7 días"` | `t('dashboard.period.7d')` |
| `"14 días"` | `t('dashboard.period.14d')` |
| `"30 días"` | `t('dashboard.period.30d')` |
| `"90 días"` | `t('dashboard.period.90d')` |
| `"Autores"` filter | `t('dashboard.filters.authors')` |
| `"Listas"` filter | `t('dashboard.filters.lists')` |
| `"Todos los autores"` | `t('dashboard.filters.allAuthors')` |
| `"Todas las listas"` | `t('dashboard.filters.allLists')` |
| `"Buscar..."` | `t('dashboard.filters.search')` |
| `"Posts"` KPI | `t('dashboard.kpis.posts')` |
| `"Reacciones"` KPI | `t('dashboard.kpis.reactions')` |
| `"Comentarios"` KPI | `t('dashboard.kpis.comments')` |
| `"Compartidos"` KPI | `t('dashboard.kpis.shares')` |
| `"Actividad Semanal"` | `t('dashboard.chart.title')` |
| `"Posts"` bar label | `t('dashboard.chart.posts')` |
| `"Reacciones"` bar label | `t('dashboard.chart.reactions')` |
| `"Temas en Tendencia"` | `t('dashboard.trending.title')` |
| `"Top Autores"` | `t('dashboard.topAuthors.title')` |
| `"Posts Destacados"` | `t('dashboard.featured.title')` |
| `"Ver post"` | `t('dashboard.featured.viewPost')` |
| `"Cargando dashboard..."` | `t('dashboard.loading')` |
| `"vs período anterior"` | `t('dashboard.vsLastPeriod')` |

- [ ] **Step 4: Commit**

```bash
git add src/components/DashboardTab.jsx
git commit -m "feat: translate DashboardTab component"
```

---

### Task 9: Translate PostsTab.jsx

**Files:**
- Modify: `src/components/PostsTab.jsx`

- [ ] **Step 1: Add import**

```js
import { useTranslation } from 'react-i18next';
```

- [ ] **Step 2: Replace `REACTION_ICONS` labels with translation keys**

The `REACTION_ICONS` map currently has hardcoded Spanish labels. Update the labels to use `t()` inside the component that renders them, or convert to a function:

```js
const REACTION_TYPES = ['LIKE', 'PRAISE', 'EMPATHY', 'INTEREST', 'ENTERTAINMENT', 'APPRECIATION'];
const REACTION_EMOJIS = {
  LIKE: '👍', PRAISE: '👏', EMPATHY: '❤️',
  INTEREST: '🤔', ENTERTAINMENT: '😄', APPRECIATION: '🙏',
};

function ReactionsBar({ reactions, likes, comments, shares }) {
  const { t } = useTranslation();
  // ... render using t(`posts.reactions.${type}`) for tooltip/aria-label
}
```

- [ ] **Step 3: Replace other strings**

| Original | Key |
|----------|-----|
| `"Posts"` heading | `t('posts.title')` |
| `"Buscar posts..."` placeholder | `t('posts.search')` |
| `"Cargando posts..."` | `t('posts.loading')` |
| `"No se encontraron posts"` | `t('posts.noResults')` |
| `"Ver en LinkedIn"` | `t('posts.viewOnLinkedIn')` |
| reaction label strings | `t(\`posts.reactions.${type}\`)` |

- [ ] **Step 4: Commit**

```bash
git add src/components/PostsTab.jsx
git commit -m "feat: translate PostsTab component"
```

---

### Task 10: Translate remaining tabs (EmpresasTab, PersonasTab, ListasTab, ConfigTab, StatsTab, LogsTab)

**Files:**
- Modify: `src/components/EmpresasTab.jsx`
- Modify: `src/components/PersonasTab.jsx`
- Modify: `src/components/ListasTab.jsx`
- Modify: `src/components/ConfigTab.jsx`
- Modify: `src/components/StatsTab.jsx`
- Modify: `src/components/LogsTab.jsx`

For each file, the pattern is identical:

- [ ] **Step 1: Read the file to identify all hardcoded strings**

```bash
grep -n '"[A-ZÁÉÍÓÚÑ]' src/components/EmpresasTab.jsx | head -30
```

Repeat for each file.

- [ ] **Step 2: Add `useTranslation` to each component**

```js
import { useTranslation } from 'react-i18next';
// inside component:
const { t } = useTranslation();
```

- [ ] **Step 3: Replace strings using the relevant namespace keys**

Use `companies.*`, `people.*`, `lists.*`, `config.*`, `stats.*`, `logs.*` and `common.*` keys from the locale files.

If a string is not yet in the locale files, add it to both `en.json` and `es.json` before referencing it in the component.

- [ ] **Step 4: Commit after each file**

```bash
git add src/components/EmpresasTab.jsx
git commit -m "feat: translate EmpresasTab"

git add src/components/PersonasTab.jsx
git commit -m "feat: translate PersonasTab"

git add src/components/ListasTab.jsx
git commit -m "feat: translate ListasTab"

git add src/components/ConfigTab.jsx
git commit -m "feat: translate ConfigTab"

git add src/components/StatsTab.jsx
git commit -m "feat: translate StatsTab"

git add src/components/LogsTab.jsx
git commit -m "feat: translate LogsTab"
```

---

### Task 11: Final verification

- [ ] **Step 1: Run dev server**

```bash
npm run dev
```

- [ ] **Step 2: Verify English default**

Open http://localhost:5173 in an incognito window (clears localStorage). Confirm all UI is in English by default.

- [ ] **Step 3: Switch to Spanish**

Click the "Español" button in the sidebar language selector. Verify all visible text switches to Spanish immediately without page reload.

- [ ] **Step 4: Verify language persists on reload**

After switching to Spanish, reload the page. Confirm Spanish is still active (stored in localStorage).

- [ ] **Step 5: Check build succeeds**

```bash
npm run build
```

Expected: no errors, dist/ folder generated.

- [ ] **Step 6: Final commit**

```bash
git add -p  # stage any remaining unstaged changes
git commit -m "feat: complete i18n multilanguage support (en/es)"
```

---

## Translation key checklist

Before considering the plan complete, verify these keys exist in both `en.json` and `es.json` and are used in components:

- [ ] All `nav.*` keys used in Dashboard.jsx
- [ ] All `login.*` keys used in Login.jsx
- [ ] All `signup.*` keys used in Signup.jsx
- [ ] All `dashboard.*` keys used in DashboardTab.jsx
- [ ] All `posts.*` keys used in PostsTab.jsx
- [ ] All `companies.*` keys used in EmpresasTab.jsx
- [ ] All `people.*` keys used in PersonasTab.jsx
- [ ] All `lists.*` keys used in ListasTab.jsx
- [ ] All `config.*` keys used in ConfigTab.jsx
- [ ] All `stats.*` keys used in StatsTab.jsx
- [ ] All `logs.*` keys used in LogsTab.jsx
- [ ] `common.*` used where applicable
- [ ] `language.*` used in LanguageSelector.jsx

## Notes

- `i18next-browser-languagedetector` checks localStorage first, then browser language. Since default is English and most browser languages differ, always ensure `fallbackLng: 'en'` is set.
- The locale files cover strings visible in the current codebase. As new strings are added to components, add them to both locale files simultaneously.
- The `AddToListDropdown.jsx` component also has user-facing strings — scan it during Task 10 and add any missing keys to the locale files.
