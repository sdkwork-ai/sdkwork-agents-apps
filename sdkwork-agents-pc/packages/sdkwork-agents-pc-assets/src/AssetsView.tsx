/**
 * The assets page: the center-column surface for the `assets` mode.
 *
 * Authority: `ASSET_SPEC.md` section 9.1. The surface hosts one panel per tab:
 * generation history for `media` assets, then one library per authored asset
 * type (speakers, characters, props, scenes). Panels own their own loading,
 * error, and empty states; this component owns selection only.
 */
import React, { useState } from 'react';
import { Hammer } from 'lucide-react';

import { AssetsHeader } from './components/AssetsHeader';
import type { AssetsTabId } from './types';
import { HistoryPanel } from './views/HistoryPanel';
import { LibraryView } from './views/LibraryView';
import { SpeakerLibraryView } from './views/SpeakerLibraryView';

const PENDING_TABS: Partial<Record<AssetsTabId, { title: string; hint: string }>> = {
  subject: {
    title: '主体能力迁移中',
    hint: '角色与主体已统一到「我的角色」，请在该资产库维护人物主体。',
  },
  canvas: {
    title: '画布不在资产体系内',
    hint: '画布属于创作编排能力，请在创作工作区打开；资产页只维护可复用的资产。',
  },
};

export const AssetsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AssetsTabId>('history');
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => {
    setRefreshKey((current) => current + 1);
  };

  return (
    <div className="flex h-full w-full flex-col bg-[var(--ag-color-background,#F4F7FC)] text-[var(--ag-color-text-primary,#0A1B3D)]">
      <AssetsHeader activeTab={activeTab} setActiveTab={setActiveTab} onRefresh={refresh} />

      <div className="flex min-h-0 flex-1 flex-col">
        {activeTab === 'history' ? <HistoryPanel key={`history-${refreshKey}`} /> : null}
        {activeTab === 'voice' ? <SpeakerLibraryView key={`voice-${refreshKey}`} /> : null}
        {activeTab === 'character' ? (
          <LibraryView key={`character-${refreshKey}`} assetType="character" />
        ) : null}
        {activeTab === 'prop' ? <LibraryView key={`prop-${refreshKey}`} assetType="prop" /> : null}
        {activeTab === 'scene' ? <LibraryView key={`scene-${refreshKey}`} assetType="scene" /> : null}
        {PENDING_TABS[activeTab] !== undefined ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-icon-default,#5B6B88)]">
              <Hammer size={24} />
            </div>
            <p className="mt-2 text-sm font-semibold text-[var(--ag-color-text-primary,#0A1B3D)]">
              {PENDING_TABS[activeTab]?.title}
            </p>
            <p className="max-w-md text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">
              {PENDING_TABS[activeTab]?.hint}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
};
