import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import { usePlan } from '../hooks/usePlan';
import EmpresasTab from './EmpresasTab';
import PersonasTab from './PersonasTab';
import ConfigTab from './ConfigTab';
import StatsTab from './StatsTab';
import LogsTab from './LogsTab';
import PostsTab from './PostsTab';
import ListasTab from './ListasTab';
import DashboardTab from './DashboardTab';
import LanguageSelector from './LanguageSelector';

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
        <rect width="32" height="32" rx="8" fill="#2563EB"/>
        <text x="5" y="23" fontFamily="Georgia, serif" fontSize="20" fontWeight="bold" fill="white">B</text>
        <circle cx="24" cy="10" r="5" fill="#1D4ED8" stroke="white" strokeWidth="1.5"/>
        <path d="M21 10 L27 10 M24 7 L24 13" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
      <span className="font-semibold text-gray-900 text-sm tracking-tight">BusinessClipping</span>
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
  { id: 'empresas', labelKey: 'nav.companies', icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0H5m14 0h2M5 21H3M9 7h1m-1 4h1m4-4h1m-1 4h1M9 21v-4a2 2 0 012-2h2a2 2 0 012 2v4"/>
    </svg>
  )},
  { id: 'personas', labelKey: 'nav.people',    icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-5.916-3.51M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a4 4 0 015.916-3.51M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
    </svg>
  )},
  { id: 'listas',   labelKey: 'nav.lists',     icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/>
    </svg>
  )},
  { id: 'stats',    labelKey: 'nav.stats',     icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
    </svg>
  )},
];

const systemTabs = [
  { id: 'config', labelKey: 'nav.config', icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
    </svg>
  )},
  { id: 'logs',   labelKey: 'nav.logs',   icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
    </svg>
  )},
];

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

const PLAN_BADGE = {
  free:      { label: 'Free',      color: 'bg-gray-100 text-gray-600' },
  basic:     { label: 'Basic',     color: 'bg-blue-100 text-blue-700' },
  pro:       { label: 'Pro',       color: 'bg-purple-100 text-purple-700' },
  corporate: { label: 'Corporate', color: 'bg-amber-100 text-amber-700' },
};

function Sidebar({ activeTab, onTabChange, email, onLogout, plan }) {
  const { t } = useTranslation();
  return (
    <aside className="w-56 shrink-0 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0">
      {/* Logo + selector de idioma */}
      <div className="px-4 py-4 border-b border-gray-100 flex items-center justify-between gap-2">
        <Logo />
        <LanguageSelector />
      </div>

      {/* Nav principal */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {mainTabs.map((tab) => (
          <NavItem key={tab.id} tab={tab} active={activeTab === tab.id} onClick={onTabChange} />
        ))}

        <div className="pt-4 mt-2 border-t border-gray-100">
          <p className="px-3 mb-1.5 text-xs font-medium text-gray-400 uppercase tracking-wider">{t('nav.system')}</p>
          {systemTabs.map((tab) => (
            <NavItem key={tab.id} tab={tab} active={activeTab === tab.id} onClick={onTabChange} />
          ))}
        </div>
      </nav>

      {/* Usuario */}
      <div className="px-3 py-4 border-t border-gray-100">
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

export default function Dashboard({ session, timezone }) {
  const [activeTab, setActiveTab] = useState('analytics');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { plan } = usePlan(session.user.id);
  const { t } = useTranslation();

  const handleLogout = async () => await supabase.auth.signOut();
  const allTabs = [...mainTabs, ...systemTabs];
  const activeTabDef = allTabs.find(tab => tab.id === activeTab);
  const activeLabel = activeTabDef ? t(activeTabDef.labelKey) : '';

  const handleTabChange = (id) => {
    setActiveTab(id);
    setDrawerOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-gray-50">

      {/* Sidebar — desktop */}
      <div className="hidden md:flex">
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          email={session.user.email}
          onLogout={handleLogout}
          plan={plan}
        />
      </div>

      {/* Drawer — mobile */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-56 bg-white shadow-xl">
            <Sidebar
              activeTab={activeTab}
              onTabChange={handleTabChange}
              email={session.user.email}
              onLogout={handleLogout}
              plan={plan}
            />
          </div>
        </div>
      )}

      {/* Contenido */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top bar — mobile */}
        <header className="md:hidden sticky top-0 z-10 bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => setDrawerOpen(true)}
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
            </svg>
          </button>
          <Logo />
          <span className="ml-auto text-sm font-medium text-gray-700">{activeLabel}</span>
          <LanguageSelector />
        </header>

        {/* Content */}
        <main className="flex-1 px-4 md:px-8 py-6 md:pt-8">
          {activeTab === 'analytics' && <DashboardTab userId={session.user.id} />}
          {activeTab === 'posts'    && <PostsTab    userId={session.user.id} />}
          {activeTab === 'empresas' && <EmpresasTab userId={session.user.id} plan={plan} />}
          {activeTab === 'personas' && <PersonasTab userId={session.user.id} plan={plan} />}
          {activeTab === 'config'   && <ConfigTab   userId={session.user.id} plan={plan} timezone={timezone} />}
          {activeTab === 'listas'   && <ListasTab   userId={session.user.id} />}
          {activeTab === 'stats'    && <StatsTab     userId={session.user.id} />}
          {activeTab === 'logs'     && <LogsTab      userId={session.user.id} />}
        </main>

        {/* Footer */}
        <footer className="px-8 py-4 border-t border-gray-100">
          <p className="text-xs text-gray-400">{t('common.copyright')}</p>
        </footer>
      </div>
    </div>
  );
}
