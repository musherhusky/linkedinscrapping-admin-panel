import { useState } from 'react';
import { supabase } from '../supabaseClient';
import EmpresasTab from './EmpresasTab';
import ConfigTab from './ConfigTab';
import StatsTab from './StatsTab';
import LogsTab from './LogsTab';
import PostsTab from './PostsTab';

function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold text-gray-900 ${className}`}>
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
        <rect width="32" height="32" rx="8" fill="#2563EB"/>
        <text x="5" y="23" fontFamily="Georgia, serif" fontSize="20" fontWeight="bold" fill="white">B</text>
        <circle cx="24" cy="10" r="5" fill="#1D4ED8" stroke="white" strokeWidth="1.5"/>
        <path d="M21 10 L27 10 M24 7 L24 13" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
      BusinessClipping
    </span>
  );
}

export default function Dashboard({ session }) {
  const [activeTab, setActiveTab] = useState('posts');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const tabs = [
    { id: 'posts',    label: '📝 Posts' },
    { id: 'empresas', label: '🏢 Empresas' },
    { id: 'config',   label: '⚙️ Configuración' },
    { id: 'stats',    label: '📊 Estadísticas' },
    { id: 'logs',     label: '📋 Logs' },
  ];

  const handleTabChange = (id) => {
    setActiveTab(id);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      {/* ── Header ── */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-3 flex justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            {/* Hamburger — solo mobile */}
            <button
              onClick={() => setDrawerOpen(true)}
              className="md:hidden p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 transition"
              aria-label="Abrir menú"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <Logo className="text-lg sm:text-xl" />
          </div>

          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <span className="text-xs sm:text-sm text-gray-600 truncate hidden sm:block">
              {session.user.email}
            </span>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 sm:px-4 sm:py-2 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition shrink-0"
            >
              <span className="hidden sm:inline">Cerrar sesión</span>
              <span className="sm:hidden">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── Tabs — solo desktop ── */}
      <div className="hidden md:block bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex gap-6">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 px-2 text-base font-medium border-b-2 transition whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Drawer — solo mobile ── */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <nav className="absolute left-0 top-0 bottom-0 w-64 bg-white shadow-xl flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <Logo className="text-base" />
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition"
                aria-label="Cerrar menú"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex-1 py-3 px-3 space-y-1 overflow-y-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={`w-full text-left px-4 py-3 rounded-lg font-medium transition text-sm ${
                    activeTab === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="px-4 py-4 border-t border-gray-200 space-y-3">
              <p className="text-xs text-gray-500 truncate">{session.user.email}</p>
              <button
                onClick={handleLogout}
                className="w-full px-4 py-2 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition"
              >
                Cerrar sesión
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* ── Content ── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-4 sm:py-8 overflow-x-hidden">
        {activeTab === 'posts'    && <PostsTab    userId={session.user.id} />}
        {activeTab === 'empresas' && <EmpresasTab userId={session.user.id} />}
        {activeTab === 'config'   && <ConfigTab   userId={session.user.id} />}
        {activeTab === 'stats'    && <StatsTab     userId={session.user.id} />}
        {activeTab === 'logs'     && <LogsTab      userId={session.user.id} />}
      </main>

      {/* ── Footer ── */}
      <footer className="bg-white border-t border-gray-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <Logo className="text-sm text-gray-600" />
          <p className="text-xs text-gray-500">© 2026 BusinessClipping. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
