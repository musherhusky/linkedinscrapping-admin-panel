import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export default function PostsTab({ userId }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    loadPosts();
  }, [userId, filter]);

  const loadPosts = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('hallon_posts')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(100);

      if (filter !== 'all') {
        query = query.eq('status', filter);
      }

      const { data, error } = await query;
      if (error) throw error;
      setPosts(data || []);
    } catch (err) {
      console.error('Error cargando posts:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'sent':
        return <span className="px-2 py-1 rounded text-xs font-semibold text-green-700 bg-green-50">✅ Enviado</span>;
      case 'extracted':
        return <span className="px-2 py-1 rounded text-xs font-semibold text-blue-700 bg-blue-50">💾 Extraído</span>;
      case 'failed':
        return <span className="px-2 py-1 rounded text-xs font-semibold text-red-700 bg-red-50">❌ Error</span>;
      default:
        return <span className="px-2 py-1 rounded text-xs font-semibold text-gray-700 bg-gray-100">{status}</span>;
    }
  };

  const getBorderColor = (status) => {
    switch (status) {
      case 'sent': return 'border-green-500';
      case 'extracted': return 'border-blue-500';
      case 'failed': return 'border-red-500';
      default: return 'border-gray-300';
    }
  };

  const filteredPosts = posts.filter((p) => {
    const term = searchTerm.toLowerCase();
    return (
      (p.titulo || '').toLowerCase().includes(term) ||
      (p.url || '').toLowerCase().includes(term) ||
      (p.company_name || '').toLowerCase().includes(term)
    );
  });

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Posts</h2>
        <button
          onClick={loadPosts}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        >
          🔄 Actualizar
        </button>
      </div>

      {/* Filtros de estado */}
      <div className="flex gap-2 flex-wrap">
        {[
          { value: 'all', label: 'Todos', activeClass: 'bg-blue-600 text-white' },
          { value: 'sent', label: '✅ Enviados', activeClass: 'bg-green-600 text-white' },
          { value: 'extracted', label: '💾 Extraídos', activeClass: 'bg-blue-600 text-white' },
          { value: 'failed', label: '❌ Errores', activeClass: 'bg-red-600 text-white' },
        ].map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`px-4 py-2 rounded-lg transition ${
              filter === f.value
                ? f.activeClass
                : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Buscador */}
      {posts.length > 0 && (
        <input
          type="text"
          placeholder="Buscar por título, URL o empresa..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        />
      )}

      {/* Lista de posts */}
      {filteredPosts.length === 0 ? (
        <div className="bg-white p-8 rounded-lg shadow text-center">
          <p className="text-gray-500">
            {posts.length === 0 ? 'No hay posts para mostrar' : 'No hay resultados para tu búsqueda'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPosts.map((post) => (
            <div
              key={post.id}
              className={`bg-white p-4 rounded-lg shadow border-l-4 ${getBorderColor(post.status)}`}
            >
              <div className="flex justify-between items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    {getStatusBadge(post.status)}
                    {post.company_name && (
                      <span className="px-2 py-1 rounded text-xs bg-gray-100 text-gray-700">
                        🏢 {post.company_name}
                      </span>
                    )}
                  </div>

                  <p className="font-medium text-gray-800 mb-1 line-clamp-2">
                    {post.titulo || '(sin título)'}
                  </p>

                  {post.url && (
                    <a
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 text-sm truncate block mb-2"
                    >
                      {post.url}
                    </a>
                  )}

                  <div className="flex gap-4 text-xs text-gray-500 flex-wrap">
                    <span>Extraído: {formatDate(post.created_at)}</span>
                    {post.sent_to_hallon && (
                      <span>Enviado: {formatDate(post.sent_to_hallon)}</span>
                    )}
                  </div>
                </div>

                {post.hallon_id && (
                  <div className="text-right shrink-0">
                    <p className="text-xs text-gray-500">Hallon ID</p>
                    <p className="text-sm font-mono font-semibold text-gray-800">{post.hallon_id}</p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="text-sm text-gray-600 text-center">
        Total: {filteredPosts.length} post(s)
        {searchTerm && ` (filtrado de ${posts.length})`}
      </div>
    </div>
  );
}
