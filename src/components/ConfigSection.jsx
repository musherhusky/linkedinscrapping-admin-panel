import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ConfigTab from './ConfigTab';
import { useTopbarSlot } from './TopbarSlot';
import EmpresasTab from './EmpresasTab';
import PersonasTab from './PersonasTab';
import TerminosTab from './TerminosTab';
import CategoriasTab from './CategoriasTab';
import ListasTab from './ListasTab';
import StatsTab from './StatsTab';
import LogsTab from './LogsTab';

const GearIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
  </svg>
);
const CompanyIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0H5m14 0h2M5 21H3M9 7h1m-1 4h1m4-4h1m-1 4h1M9 21v-4a2 2 0 012-2h2a2 2 0 012 2v4"/>
  </svg>
);
const PeopleIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a4 4 0 00-5.916-3.51M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a4 4 0 015.916-3.51M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
  </svg>
);
const TermsIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.35-5.65a7 7 0 11-14 0 7 7 0 0114 0z"/>
  </svg>
);
const CategoryIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5.586a1 1 0 01.707.293l6.414 6.414a1 1 0 010 1.414l-8.586 8.586a1 1 0 01-1.414 0L3.293 13.293a1 1 0 010-1.414L7 3z"/>
  </svg>
);
const ListIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/>
  </svg>
);
const StatsIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
  </svg>
);
const LogsIcon = (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
  </svg>
);

export default function ConfigSection({ userId, plan, timezone, counts = {} }) {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState('settings');

  const items = [
    { id: 'settings', titleKey: 'nav.config',    subKey: 'configSection.settingsSub',  icon: GearIcon },
    { id: 'empresas', titleKey: 'nav.companies', subKey: 'configSection.companiesSub', icon: CompanyIcon },
    { id: 'personas', titleKey: 'nav.people',    subKey: 'configSection.peopleSub',    icon: PeopleIcon },
    { id: 'terminos', titleKey: 'nav.terms',     subKey: 'configSection.termsSub',     icon: TermsIcon },
    { id: 'categorias', titleKey: 'nav.categories', subKey: 'configSection.categoriesSub', icon: CategoryIcon },
    { id: 'listas',   titleKey: 'nav.lists',     subKey: 'configSection.listsSub',     icon: ListIcon },
    { id: 'stats',    titleKey: 'nav.stats',     subKey: 'configSection.statsSub',     icon: StatsIcon },
    { id: 'logs',     titleKey: 'nav.logs',      subKey: 'configSection.logsSub',      icon: LogsIcon },
  ];

  const activeItem = items.find((i) => i.id === subTab) || items[0];
  useTopbarSlot(() => ({ title: t(activeItem.titleKey) }), [subTab]);

  const renderPanel = () => {
    switch (subTab) {
      case 'empresas': return <EmpresasTab userId={userId} plan={plan} />;
      case 'personas': return <PersonasTab userId={userId} plan={plan} />;
      case 'terminos': return <TerminosTab userId={userId} plan={plan} />;
      case 'categorias': return <CategoriasTab userId={userId} />;
      case 'listas':   return <ListasTab   userId={userId} />;
      case 'stats':    return <StatsTab    userId={userId} />;
      case 'logs':     return <LogsTab     userId={userId} />;
      case 'settings':
      default:         return <ConfigTab   userId={userId} plan={plan} timezone={timezone} />;
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-5">
      <aside className="lg:w-64 lg:shrink-0">
        <nav aria-label={t('nav.config')} className="bg-panel rounded-lg border border-line p-1.5 lg:sticky lg:top-4 space-y-0.5">
          {items.map((item) => {
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSubTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-start gap-2.5 px-3 py-2.5 rounded-md text-left transition-colors ${
                  active ? 'bg-acc-soft text-acc-deep' : 'text-ink2 hover:bg-panel2'
                }`}
              >
                <span className={`mt-0.5 ${active ? 'text-acc' : 'text-mut'}`}>{item.icon}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-tight">{t(item.titleKey)}</span>
                  <span className={`block text-xs leading-tight mt-0.5 ${active ? 'text-acc' : 'text-mut'}`}>
                    {t(item.subKey)}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="flex-1 min-w-0">
        {renderPanel()}
      </div>
    </div>
  );
}
