import { useTranslation } from 'react-i18next';
import { PERIODS } from '../lib/periods';

export default function PeriodButtons({ value, onChange, className = '', fill = false }) {
  const { t } = useTranslation();
  return (
    <div className={`${fill ? 'flex w-full gap-1' : 'inline-flex gap-0.5'} bg-gray-100 rounded-lg p-1 ${className}`}>
      {PERIODS.map((p) => (
        <button
          key={p.key}
          onClick={() => onChange(p.key)}
          className={`rounded-md text-sm font-medium transition-colors ${fill ? 'flex-1 text-center py-1.5' : 'px-2.5 py-1'} ${
            value === p.key
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {t(`period.${p.key}`)}
        </button>
      ))}
    </div>
  );
}
