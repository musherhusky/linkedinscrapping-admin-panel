// ── Shared design tokens ─────────────────────────────────────────────────────
// Notion/Linear light style system

export function PageHeader({ title, meta, actions }) {
  return (
    <div className="flex items-start justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold text-gray-900 leading-tight">{title}</h1>
        {meta && <p className="text-sm text-gray-500 mt-0.5">{meta}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export const btn = {
  primary:   'inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
  secondary: 'inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
  ghost:     'inline-flex items-center gap-1.5 px-3 py-1.5 text-gray-600 text-sm font-medium rounded-md hover:bg-gray-100 transition-colors',
  danger:    'inline-flex items-center gap-1.5 px-3 py-1.5 text-red-500 text-sm font-medium rounded-md hover:bg-red-50 transition-colors',
  icon:      'p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors',
};

export const input =
  'w-full px-3 py-1.5 border border-gray-300 rounded-md text-sm placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors';

export const card = 'bg-white rounded-lg border border-gray-200';

export const STATUS = {
  sent:      { dot: 'bg-green-500',  badge: 'bg-green-50 text-green-700',  border: 'border-l-green-500',  label: 'Enviado'  },
  extracted: { dot: 'bg-gray-400',   badge: 'bg-gray-100 text-gray-600',   border: 'border-l-gray-300',   label: 'Extraído' },
  failed:    { dot: 'bg-red-500',    badge: 'bg-red-50 text-red-600',      border: 'border-l-red-500',    label: 'Error'    },
};

// SVG icons (w-4 h-4)
export const Icon = {
  Refresh: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
    </svg>
  ),
  Plus: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/>
    </svg>
  ),
  Filter: () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 4h18M7 10h10M11 16h2"/>
    </svg>
  ),
  ChevronDown: () => (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/>
    </svg>
  ),
  X: () => (
    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
    </svg>
  ),
  Pencil: () => (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
    </svg>
  ),
};

export function Spinner() {
  return <div className="w-5 h-5 rounded-full border-2 border-gray-200 border-t-blue-600 animate-spin" />;
}

export function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.extracted;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${s.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-1">
      <button onClick={() => onPage(Math.max(0, page - 1))} disabled={page === 0}
        className="px-2.5 py-1.5 text-sm text-gray-600 rounded-md border border-gray-200 hover:bg-gray-50 disabled:opacity-40 transition-colors">
        ‹
      </button>
      <span className="px-3 py-1.5 text-sm text-gray-600">
        {page + 1} / {totalPages}
      </span>
      <button onClick={() => onPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1}
        className="px-2.5 py-1.5 text-sm text-gray-600 rounded-md border border-gray-200 hover:bg-gray-50 disabled:opacity-40 transition-colors">
        ›
      </button>
    </div>
  );
}

export function EmptyState({ message, action }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 py-16 flex flex-col items-center gap-3">
      <p className="text-sm text-gray-500">{message}</p>
      {action && (
        <button onClick={action.onClick} className="text-sm text-blue-600 hover:underline">
          {action.label}
        </button>
      )}
    </div>
  );
}
