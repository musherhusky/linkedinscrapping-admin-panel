import { useTranslation } from 'react-i18next';

// Añade aquí nuevos idiomas en el futuro
const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
];

export default function LanguageSelector() {
  const { i18n } = useTranslation();
  const current = i18n.language?.split('-')[0] || 'en';

  return (
    <div className="relative">
      <select
        value={LANGUAGES.some((l) => l.code === current) ? current : 'en'}
        onChange={(e) => i18n.changeLanguage(e.target.value)}
        className="w-full appearance-none bg-panel2 border border-line rounded-lg pl-3 pr-8 py-2 text-sm text-ink2 hover:bg-panel2 focus:outline-none focus:ring-2 focus:ring-acc transition-colors cursor-pointer"
        aria-label="Language"
      >
        {LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.label}
          </option>
        ))}
      </select>
      <svg
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-mut"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
      </svg>
    </div>
  );
}
