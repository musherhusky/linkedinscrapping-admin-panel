// ── Shared primitives (design-system tokens) ─────────────────────────────────
import { useTranslation } from 'react-i18next';

export function PageHeader({ title, meta, actions }) {
  return (
    <div className="flex items-start justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold text-ink leading-tight">{title}</h1>
        {meta && <p className="text-sm text-mut mt-0.5">{meta}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

const btnBase = 'press-active transition-[transform,background-color,color,border-color] duration-150 ease-out active:scale-[0.97] disabled:active:scale-100';
export const btn = {
  primary:   `${btnBase} inline-flex items-center gap-1.5 px-3 py-1.5 bg-acc-fill text-white text-sm font-medium rounded-btn hover:bg-acc-fill-h disabled:opacity-50 disabled:cursor-not-allowed`,
  secondary: `${btnBase} inline-flex items-center gap-1.5 px-3 py-1.5 border border-line bg-panel text-ink2 text-sm font-medium rounded-btn hover:border-line2 hover:text-ink disabled:opacity-50 disabled:cursor-not-allowed`,
  ghost:     `${btnBase} inline-flex items-center gap-1.5 px-3 py-1.5 text-ink2 text-sm font-medium rounded-btn hover:bg-panel2`,
  danger:    `${btnBase} inline-flex items-center gap-1.5 px-3 py-1.5 text-bad text-sm font-medium rounded-btn hover:bg-[color-mix(in_srgb,var(--bad)_10%,transparent)]`,
  icon:      `${btnBase} p-1.5 rounded-btn text-mut hover:text-ink hover:bg-panel2`,
};

export const input =
  'w-full px-3 py-1.5 bg-panel2 text-ink border border-line rounded-input text-sm placeholder:text-mut focus:outline-none focus:ring-1 focus:ring-acc focus:border-acc transition-colors';

export const card = 'bg-panel rounded-tile border border-line shadow-tile';

export const STATUS = {
  sent:      { dot: 'bg-good', badge: 'bg-[color-mix(in_srgb,var(--good)_12%,transparent)] text-good', border: 'border-l-good',  label: 'Enviado'  },
  extracted: { dot: 'bg-mut',  badge: 'bg-panel2 text-ink2',                                          border: 'border-l-line2', label: 'Extraído' },
  failed:    { dot: 'bg-bad',  badge: 'bg-[color-mix(in_srgb,var(--bad)_12%,transparent)] text-bad',  border: 'border-l-bad',   label: 'Error'    },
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
  return <div className="w-5 h-5 rounded-full border-2 border-line border-t-acc animate-spin" />;
}

export function StatusBadge({ status }) {
  const { t } = useTranslation();
  const key = STATUS[status] ? status : 'extracted';
  const s = STATUS[key];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${s.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {t(`common.status.${key}`)}
    </span>
  );
}

export function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-1">
      <button onClick={() => onPage(Math.max(0, page - 1))} disabled={page === 0}
        className="px-2.5 py-1.5 text-sm text-ink2 rounded-btn border border-line hover:bg-panel2 disabled:opacity-40 transition-colors">
        ‹
      </button>
      <span className="px-3 py-1.5 text-sm text-ink2">
        {page + 1} / {totalPages}
      </span>
      <button onClick={() => onPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1}
        className="px-2.5 py-1.5 text-sm text-ink2 rounded-btn border border-line hover:bg-panel2 disabled:opacity-40 transition-colors">
        ›
      </button>
    </div>
  );
}

export function EmptyState({ message, action }) {
  return (
    <div className="bg-panel rounded-tile border border-line py-16 flex flex-col items-center gap-3">
      <p className="text-sm text-mut">{message}</p>
      {action && (
        <button onClick={action.onClick} className="text-sm text-acc hover:underline">
          {action.label}
        </button>
      )}
    </div>
  );
}
