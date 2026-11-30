/**
 * Header tabs for the assets workbench surface.
 *
 * Authority: `ASSET_SPEC.md` section 9.1. The tab order is generation history,
 * the four asset libraries (speakers, characters, props, scenes), then the
 * pre-existing workbench tabs. Every tab renders its own panel; the header owns
 * selection only.
 */
import React from 'react';
import { RefreshCw } from 'lucide-react';
import { cn } from '@sdkwork/agents-pc-commons';

import { ASSETS_TABS, type AssetsTabId } from '../types';

export interface AssetsHeaderProps {
  activeTab: AssetsTabId;
  setActiveTab: (tab: AssetsTabId) => void;
  /** Reloads the active panel; undefined hides the refresh control. */
  onRefresh?: () => void;
}

export const AssetsHeader: React.FC<AssetsHeaderProps> = ({ activeTab, setActiveTab, onRefresh }) => (
  <div className="flex items-center justify-between px-6 py-4">
    <div className="flex items-center space-x-6" role="tablist" aria-label="资产分类">
      {ASSETS_TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          onClick={() => setActiveTab(tab.id)}
          className={cn(
            'relative pb-1 text-sm font-medium transition-colors',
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

    {onRefresh !== undefined ? (
      <div className="flex items-center space-x-3">
        <button
          type="button"
          onClick={onRefresh}
          className="flex h-8 items-center gap-1.5 rounded-lg bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 text-xs font-medium text-[var(--ag-color-text-primary,#0A1B3D)] transition-colors hover:bg-[var(--ag-color-surface-strong,#DCE8F9)]"
        >
          <RefreshCw size={12} className="text-[var(--ag-color-icon-default,#5B6B88)]" />
          刷新
        </button>
      </div>
    ) : null}
  </div>
);
