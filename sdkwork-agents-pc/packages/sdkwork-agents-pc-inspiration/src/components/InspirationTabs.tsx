import React from 'react';
import { Search, Plus } from 'lucide-react';
import { cn } from '@sdkwork/agents-pc-commons';
import { translateInspirationText as t } from '../i18n';

interface InspirationTabsProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export const InspirationTabs: React.FC<InspirationTabsProps> = ({
activeTab,
setActiveTab,
searchQuery,
setSearchQuery
}) => {
  const TABS = [
    { id: 'discover', label: t('agents.inspiration.tabs.discover') },
    { id: 'skills', label: t('agents.inspiration.tabs.skills') },
    { id: 'shorts', label: t('agents.inspiration.tabs.shorts') },
    { id: 'activities', label: t('agents.inspiration.tabs.activities') },
  ];

  return (
    <div className="flex items-center justify-between mb-8">
      <div className="flex items-center gap-6 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        <div className="flex gap-1 bg-[var(--ag-color-surface-muted,#EAF1FB)] rounded-xl p-1">
          {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setSearchQuery('');
              }}
                className={cn(
                "px-5 py-1.5 rounded-lg text-[13px] font-semibold transition-colors whitespace-nowrap",
                activeTab === tab.id
                  ? "bg-[var(--ag-color-surface,#FFFFFF)] dark:bg-[var(--ag-color-surface-strong,#26262A)] text-[var(--ag-color-primary,#165DFF)]"
                  : "text-[var(--ag-color-text-secondary,#5B6B88)] hover:text-[var(--ag-color-text-primary,#0A1B3D)]"
              )}
              >
                {tab.label}
              </button>
          ))}
        </div>
        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ag-color-icon-default,#5B6B88)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={activeTab === 'skills'
              ? t('agents.inspiration.tabs.searchSkills')
              : activeTab === 'activities'
                ? t('agents.inspiration.tabs.searchActivities')
                : t('agents.inspiration.tabs.searchDefault')}
            className="bg-[var(--ag-color-surface-muted,#EAF1FB)] rounded-full pl-9 pr-4 py-1.5 text-[13px] text-[var(--ag-color-text-primary,#0A1B3D)] placeholder-[var(--ag-color-text-tertiary,#8A97AD)] focus:outline-none w-[220px] transition-colors"
          />
        </div>
      </div>

      {/* "+ 发布短片" Button shown ONLY under Short Video (短片) Tab */}
      {activeTab === 'shorts' && (
          <button className="flex items-center gap-1.5 bg-[var(--ag-color-primary,#165DFF)] hover:bg-[var(--ag-color-primary-hover,#4080FF)] text-white rounded-xl px-4 py-2 text-[13px] font-semibold transition-colors shrink-0">
            <Plus size={15} />
              {t('agents.inspiration.tabs.publishShort')}
          </button>
      )}
    </div>
  );
};
