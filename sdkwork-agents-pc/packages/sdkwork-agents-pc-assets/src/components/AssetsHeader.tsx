/**
 * Header toolbar for the assets workbench surface.
 *
 * Authority: `ASSET_SPEC.md` section 9.1. The tab order is generation history,
 * the four asset libraries (speakers, characters, props, scenes), then the
 * pre-existing workbench tabs. The header owns selection plus the active
 * panel's filter, record count, and primary create action, so a panel never
 * repeats heading copy the toolbar already states.
 */
import React from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { cn } from '@sdkwork/agents-pc-commons';

import { formatAssetsNumber, t } from '../i18n';
import { ASSETS_TABS, type AssetsTabId } from '../types';

/** Filter input owned by the active panel and rendered at the toolbar's right. */
export interface AssetsHeaderSearch {
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}

/** Record count of the active panel. */
export interface AssetsHeaderCount {
  /** Records the current query leaves visible. */
  visible: number;
  /** Records the active panel holds. */
  total: number;
}

/** Primary create action of the active panel, rendered after the refresh control. */
export interface AssetsHeaderAction {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
}

export interface AssetsHeaderProps {
  activeTab: AssetsTabId;
  setActiveTab: (tab: AssetsTabId) => void;
  /** Reloads the active panel; undefined hides the refresh control. */
  onRefresh?: () => void;
  /** Active panel's filter input; undefined hides the search control. */
  search?: AssetsHeaderSearch;
  /** Active panel's record count; undefined hides the count. */
  count?: AssetsHeaderCount;
  /** Active panel's create action; undefined hides the primary button. */
  action?: AssetsHeaderAction;
}

/**
 * @param count - visible and total records of the active panel.
 * @returns the toolbar count label, naming the hidden remainder while filtering.
 */
export function formatAssetsCount(count: AssetsHeaderCount): string {
  const total = formatAssetsNumber(count.total);
  return count.visible === count.total
    ? t('agents.assets.header.count.total', { total })
    : t('agents.assets.header.count.filtered', { visible: formatAssetsNumber(count.visible), total });
}

export const AssetsHeader: React.FC<AssetsHeaderProps> = ({
  activeTab,
  setActiveTab,
  onRefresh,
  search,
  count,
  action,
}) => (
  <div className="flex items-center gap-4 px-6 py-4">
    <div
      role="tablist"
      aria-label={t('agents.assets.tabs.label')}
      className="flex min-w-0 items-center gap-5 overflow-x-auto"
    >
      {ASSETS_TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          onClick={() => setActiveTab(tab.id)}
          className={cn(
            'relative shrink-0 pb-1 text-sm font-medium transition-colors',
            activeTab === tab.id
              ? 'text-[var(--ag-color-primary,#165DFF)]'
              : 'text-[var(--ag-color-text-secondary,#5B6B88)] hover:text-[var(--ag-color-text-primary,#0A1B3D)]',
          )}
        >
          {tab.label}
          {activeTab === tab.id ? (
            <span className="absolute -bottom-1 left-1/2 h-[2px] w-4 -translate-x-1/2 rounded-full bg-[var(--ag-color-primary,#165DFF)]" />
          ) : null}
        </button>
      ))}
    </div>

    <div className="ml-auto flex shrink-0 items-center gap-2">
      {search !== undefined ? (
        <label className="relative flex items-center">
          <Search
            size={13}
            aria-hidden
            className="pointer-events-none absolute left-2.5 text-[var(--ag-color-icon-default,#5B6B88)]"
          />
          <input
            type="search"
            value={search.value}
            onChange={(event) => search.onChange(event.target.value)}
            placeholder={search.placeholder}
            aria-label={search.placeholder}
            className="h-8 w-44 rounded-lg bg-[var(--ag-color-surface,#FFFFFF)] pl-8 pr-3 text-xs text-[var(--ag-color-text-primary,#0A1B3D)] outline-none ring-1 ring-[var(--ag-color-surface-strong,#DCE8F9)] transition-shadow placeholder:text-[var(--ag-color-text-tertiary,#8A97AD)] focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
          />
        </label>
      ) : null}

      {count !== undefined ? (
        <span className="whitespace-nowrap text-xs text-[var(--ag-color-text-tertiary,#8A97AD)]">
          {formatAssetsCount(count)}
        </span>
      ) : null}

      {onRefresh !== undefined ? (
        <button
          type="button"
          onClick={onRefresh}
          className="flex h-8 items-center gap-1.5 rounded-lg bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 text-xs font-medium text-[var(--ag-color-text-primary,#0A1B3D)] transition-colors hover:bg-[var(--ag-color-surface-strong,#DCE8F9)]"
        >
          <RefreshCw size={12} className="text-[var(--ag-color-icon-default,#5B6B88)]" />
          {t('agents.assets.header.refresh')}
        </button>
      ) : null}

      {action !== undefined ? (
        <button
          type="button"
          onClick={action.onClick}
          className="flex h-8 items-center gap-1.5 rounded-lg bg-[var(--ag-color-primary,#165DFF)] px-3 text-xs font-medium text-[var(--ag-color-primary-on,#FFFFFF)] transition-colors hover:bg-[var(--ag-color-primary-hover,#4080FF)]"
        >
          {action.icon}
          {action.label}
        </button>
      ) : null}
    </div>
  </div>
);
