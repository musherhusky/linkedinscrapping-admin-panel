import { useTranslation } from 'react-i18next';
import { PERIODS } from '../lib/periods';

export default function PeriodButtons({ value, onChange, className = '', fill = false }) {
  const { t } = useTranslation();
  return (
    <div className={`${fill ? 'flex w-full' : 'inline-flex'} bg-gray-100 rounded-md p-0.5 gap-0.5 ${className}`}>
      {PERIODS.map((p) => (
        <button
          key={p.key}
          onClick={() => onChange(p.key)}
          className={`px-2.5 py-1 rounded text-sm font-medium transition-colors ${fill ? 'flex-1 text-center' : ''} ${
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
