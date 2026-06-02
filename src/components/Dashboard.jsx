import { useState } from 'react';
import { supabase } from '../supabaseClient';
import EmpresasTab from './EmpresasTab';
import ConfigTab from './ConfigTab';
import StatsTab from './StatsTab';
import LogsTab from './LogsTab';
import PostsTab from './PostsTab';

export default function Dashboard({ session }) {
  const [activeTab, setActiveTab] = useState('empresas');

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const tabs = [
    { id: 'empresas', label: '🏢 Empresas', icon: '📌' },
    { id: 'posts', label: '📝 Posts', icon: '📝' },
    { id: 'config', label: '⚙️ Configuración', icon: '⚙️' },
    { id: 'stats', label: '📊 Estadísticas', icon: '📈' },
    { id: 'logs', label: '📋 Logs', icon: '📝' },
  ];

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-3 flex justify-between items-center gap-3">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-800 shrink-0">Hallon</h1>
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <span className="text-xs sm:text-sm text-gray-600 truncate hidden xs:block sm:block">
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

      {/* Tabs — scrollable horizontally on mobile */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-2 sm:px-4 overflow-x-auto">
          <div className="flex gap-1 sm:gap-6 min-w-max sm:min-w-0">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 sm:py-4 px-3 sm:px-2 text-sm sm:text-base font-medium border-b-2 transition whitespace-nowrap ${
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

      {/* Content */}
      <main className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-8 overflow-x-hidden">
        {activeTab === 'empresas' && <EmpresasTab userId={session.user.id} />}
        {activeTab === 'posts' && <PostsTab userId={session.user.id} />}
        {activeTab === 'config' && <ConfigTab userId={session.user.id} />}
        {activeTab === 'stats' && <StatsTab userId={session.user.id} />}
        {activeTab === 'logs' && <LogsTab userId={session.user.id} />}
      </main>
    </div>
  );
}
