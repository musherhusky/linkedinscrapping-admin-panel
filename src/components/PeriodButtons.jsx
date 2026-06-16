import { useTranslation } from 'react-i18next';
import { PERIODS } from '../lib/periods';

export default function PeriodButtons({ value, onChange, className = '', fill = false }) {
  const { t } = useTranslation();
  return (
    <div className={`${fill ? 'flex w-full gap-1' : 'inline-flex gap-0.5'} bg-panel2 rounded-lg p-1 ${className}`}>
      {PERIODS.map((p) => (
        <button
          key={p.key}
          onClick={() => onChange(p.key)}
          className={`press-active rounded-md text-sm font-medium transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.97] ${fill ? 'flex-1 text-center py-1.5' : 'px-2.5 py-1'} ${
            value === p.key
              ? 'bg-panel text-ink shadow-sm'
              : 'text-mut hover:text-ink'
          }`}
        >
          {t(`period.${p.key}`)}
        </button>
      ))}
    </div>
  );
}
