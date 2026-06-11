import { useTranslation } from 'react-i18next';

export default function LanguageSelector() {
  const { i18n, t } = useTranslation();

  return (
    <div className="px-3 py-2">
      <p className="text-xs text-gray-400 mb-1.5">{t('language.label')}</p>
      <div className="flex gap-1.5">
        {['en', 'es'].map((lang) => (
          <button
            key={lang}
            onClick={() => i18n.changeLanguage(lang)}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors ${
              i18n.language === lang
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {t(`language.${lang}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
