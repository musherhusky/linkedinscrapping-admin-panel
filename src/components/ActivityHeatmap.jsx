import { useTranslation } from 'react-i18next';

// Single-letter weekday labels, Monday first (index matches heatmap row order).
const DAY_LETTERS_EN = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_LETTERS_ES = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Blue intensity scale (light -> dark). Index 0 is reserved for empty cells.
const SCALE = ['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb'];

function cellColor(count, max) {
  if (!count || max <= 0) return SCALE[0];
  const steps = SCALE.length - 1;            // usable steps above "empty"
  const idx = 1 + Math.round((steps - 1) * (count / max));
  return SCALE[Math.min(SCALE.length - 1, idx)];
}

export default function ActivityHeatmap({ data }) {
  const { t, i18n } = useTranslation();
  const dayLetters = i18n.language === 'es' ? DAY_LETTERS_ES : DAY_LETTERS_EN;
  const { rows, max, nBands, singleRow } = data;

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5 h-full flex flex-col">
      <h2 className="text-sm font-medium text-gray-900 mb-4 flex items-center gap-1.5">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        {t('dashboard.heatmap.title')}
      </h2>

      <div className="flex-1 flex flex-col justify-center">
        <div className="space-y-1">
          {rows.map((row, ri) => (
            <div key={ri} className="flex items-center gap-2">
              <span className="w-4 shrink-0 text-[11px] text-gray-400 font-medium text-center">
                {singleRow ? '' : dayLetters[ri]}
              </span>
              <div className="flex-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${nBands}, minmax(0, 1fr))` }}>
                {row.cells.map((count, ci) => (
                  <div
                    key={ci}
                    className="rounded-md h-7"
                    style={{ backgroundColor: cellColor(count, max) }}
                    title={count > 0 ? `${count}` : ''}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Hour axis: 00h … 12h … 23h */}
        <div className="flex items-center gap-2 mt-2">
          <span className="w-4 shrink-0" />
          <div className="flex-1 flex justify-between text-[11px] text-gray-400">
            <span>00 h</span>
            <span>12 h</span>
            <span>23 h</span>
          </div>
        </div>
      </div>
    </div>
  );
}
