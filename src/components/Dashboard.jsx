import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../supabaseClient';
import { usePlan } from '../hooks/usePlan';
import { useCounts } from '../hooks/useCounts';
import PostsTab from './PostsTab';
import InsightsTab from './InsightsTab';
import DashboardTab from './DashboardTab';
import AudienciaTab from './AudienciaTab';
import ConfigSection from './ConfigSection';
import LanguageSelector from './LanguageSelector';
import { Caps, Badge } from './ds';
import ThemeToggle from './ThemeToggle';
import { TopbarProvider } from './TopbarSlot';
import AssistantWidget from './assistant/AssistantWidget';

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
  { id: 'insights', labelKey: 'nav.insights', icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/>
    </svg>
  )},
  { id: 'audiencia', labelKey: 'nav.audiencia', icon: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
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

function userInitials(email) {
  return (email || '?').split('@')[0].slice(0, 2).toUpperCase();
}

function NavItem({ tab, active, collapsed, count, onClick }) {
  const { t } = useTranslation();
  const label = t(tab.labelKey);
  return (
    <button
      onClick={() => onClick(tab.id)}
      title={collapsed ? label : undefined}
      className={`press-active w-full flex items-center gap-2.5 px-[11px] py-[9px] rounded-nav text-[13px] border transition-[transform,background-color,color,border-color] duration-150 ease-out active:scale-[0.98] ${collapsed ? 'justify-center' : ''} ${
        active
          ? 'bg-[color-mix(in_srgb,var(--acc-soft)_55%,transparent)] text-acc-deep font-semibold border-[color-mix(in_srgb,var(--acc)_30%,transparent)]'
          : 'text-ink2 border-transparent hover:bg-panel2 hover:text-ink'
      }`}
    >
      <span className={active ? 'text-acc' : 'text-mut'}>{tab.icon}</span>
      {!collapsed && <span className="truncate">{label}</span>}
      {!collapsed && count != null && (
        <span className={`ml-auto font-mono text-[10.5px] ${active ? 'text-acc-deep' : 'text-mut'}`}>{count}</span>
      )}
    </button>
  );
}

function Sidebar({ activeTab, onTabChange, email, onLogout, plan, counts = {}, collapsed, onToggleCollapse, showCollapse = true }) {
  const { t } = useTranslation();
  return (
    <aside className={`shrink-0 bg-panel border-r border-line flex flex-col h-screen sticky top-0 transition-[width] duration-150 ${collapsed ? 'w-[70px]' : 'w-[236px]'}`}>
      {/* Logo + collapse toggle */}
      <div className={`px-3 h-[60px] shrink-0 border-b border-line flex items-center gap-2 ${collapsed ? 'justify-center' : 'justify-between'}`}>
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
          <NavItem key={tab.id} tab={tab} active={activeTab === tab.id} collapsed={collapsed} count={counts[tab.id]} onClick={onTabChange} />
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
        <div className={`flex items-center gap-2.5 mb-2 ${collapsed ? 'justify-center' : 'px-1'}`}>
          <span className="shrink-0 w-[33px] h-[33px] rounded-[10px] bg-[#7C3AED] text-white text-xs font-semibold flex items-center justify-center" aria-hidden="true">
            {userInitials(email)}
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-xs text-mut truncate">{email}</p>
              {plan && (
                <Badge className="mt-1">
                  {PLAN_LABEL[plan.plan_id] || plan.plan_id}
                  {plan.status === 'trialing' && ' · Trial'}
                  {plan.status === 'past_due' && ' · ⚠️'}
                </Badge>
              )}
            </div>
          )}
        </div>
        {!collapsed && <div className="px-1 mb-2"><LanguageSelector /></div>}
        <button
          onClick={onLogout}
          title={collapsed ? t('nav.logout') : undefined}
          className={`press-active w-full flex items-center gap-2.5 px-3 py-2 rounded-nav text-[13px] text-bad hover:bg-[color-mix(in_srgb,var(--bad)_10%,transparent)] transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.98] ${collapsed ? 'justify-center' : ''}`}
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
  const [slot, setSlot] = useState(null);
  const { plan } = usePlan(session.user.id);
  const counts = useCounts(session.user.id);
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
    <>
    <div className="flex min-h-screen bg-bg">

      {/* Sidebar — desktop */}
      <div className="hidden md:flex">
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          email={session.user.email}
          onLogout={handleLogout}
          plan={plan}
          counts={counts}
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
              counts={counts}
              collapsed={false}
              onToggleCollapse={() => {}}
              showCollapse={false}
            />
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Topbar — desktop */}
        <header className="hidden md:flex sticky top-0 z-10 h-[60px] items-center justify-between gap-3 bg-panel border-b border-line px-7">
          <h1 className="text-base font-semibold text-ink tracking-tight truncate">{slot?.title}</h1>
          <div className="flex items-center gap-2 shrink-0">
            {slot?.actions ?? <ThemeToggle />}
          </div>
        </header>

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
          <ThemeToggle />
        </header>

        {/* Content */}
        <main className="flex-1 px-4 md:px-8 py-6 md:pt-8">
          <TopbarProvider value={setSlot}>
            {activeTab === 'analytics' && <DashboardTab userId={session.user.id} />}
            {activeTab === 'posts'    && <PostsTab    userId={session.user.id} />}
            {activeTab === 'insights'  && <InsightsTab />}
            {activeTab === 'audiencia' && <AudienciaTab userId={session.user.id} />}
            {activeTab === 'config'    && <ConfigSection userId={session.user.id} plan={plan} timezone={timezone} counts={counts} />}
          </TopbarProvider>
        </main>

        {/* Footer */}
        <footer className="px-8 py-4 border-t border-line">
          <p className="text-xs text-mut">{t('common.copyright')}</p>
        </footer>
      </div>
    </div>
    <AssistantWidget />
    </>
  );
}
