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
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-800">Hallon</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{session.user.email}</span>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 flex gap-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-4 px-2 font-medium border-b-2 transition ${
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

      {/* Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {activeTab === 'empresas' && <EmpresasTab userId={session.user.id} />}
        {activeTab === 'posts' && <PostsTab userId={session.user.id} />}
        {activeTab === 'config' && <ConfigTab userId={session.user.id} />}
        {activeTab === 'stats' && <StatsTab userId={session.user.id} />}
        {activeTab === 'logs' && <LogsTab userId={session.user.id} />}
      </main>
    </div>
  );
}
