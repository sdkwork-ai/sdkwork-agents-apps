/**
 * The assets page: the center-column surface for the `assets` mode.
 *
 * Authority: `ASSET_SPEC.md` section 9.1. The surface hosts one panel per tab:
 * generation history for `media` assets, then one library per authored asset
 * type (speakers, characters, props, scenes). The header owns tab selection plus
 * the active panel's filter, count, and create action; panels own the data and
 * their dialogs for editing an existing entity.
 */
import React, { useCallback, useState } from 'react';
import { Hammer, Mic, Plus } from 'lucide-react';

import { t, type AgentsPcAssetsMessageKey } from './i18n';
import {
  AssetsHeader,
  type AssetsHeaderAction,
  type AssetsHeaderCount,
  type AssetsHeaderSearch,
} from './components/AssetsHeader';
import { EntityEditorDialog } from './components/library/EntityEditorDialog';
import { CloneVoiceDialog } from './components/voice/CloneVoiceDialog';
import { isSpeakerLibraryAvailable } from './services/SpeakerLibraryService';
import type { AssetsTabId, LibraryAssetType } from './types';
import { HistoryPanel } from './views/HistoryPanel';
import { LibraryView } from './views/LibraryView';
import { SpeakerLibraryView } from './views/SpeakerLibraryView';

const PENDING_TABS: Partial<
  Record<AssetsTabId, { title: AgentsPcAssetsMessageKey; hint: AgentsPcAssetsMessageKey }>
> = {
  subject: {
    title: 'agents.assets.pending.subject.title',
    hint: 'agents.assets.pending.subject.hint',
  },
  canvas: {
    title: 'agents.assets.pending.canvas.title',
    hint: 'agents.assets.pending.canvas.hint',
  },
};

/** Tabs backed by a loaded panel: they own a filter, a count, and a create action. */
const SEARCH_PLACEHOLDER: Partial<Record<AssetsTabId, AgentsPcAssetsMessageKey>> = {
  history: 'agents.assets.search.history',
  voice: 'agents.assets.search.voice',
  character: 'agents.assets.search.character',
  prop: 'agents.assets.search.prop',
  scene: 'agents.assets.search.scene',
};

const CREATE_LABEL: Record<LibraryAssetType, AgentsPcAssetsMessageKey> = {
  voice: 'agents.assets.create.voice',
  character: 'agents.assets.create.character',
  prop: 'agents.assets.create.prop',
  scene: 'agents.assets.create.scene',
};

/** @param tab - candidate tab id. @returns whether the tab hosts an authored library. */
function isLibraryTab(tab: AssetsTabId): tab is LibraryAssetType {
  return tab === 'voice' || tab === 'character' || tab === 'prop' || tab === 'scene';
}

export const AssetsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AssetsTabId>('history');
  const [refreshKey, setRefreshKey] = useState(0);
  const [query, setQuery] = useState('');
  const [count, setCount] = useState<AssetsHeaderCount>({ visible: 0, total: 0 });
  const [createTarget, setCreateTarget] = useState<LibraryAssetType | null>(null);

  const refresh = useCallback(() => {
    setRefreshKey((current) => current + 1);
  }, []);

  const selectTab = useCallback((tab: AssetsTabId) => {
    setActiveTab(tab);
    setQuery('');
    setCount({ visible: 0, total: 0 });
    setCreateTarget(null);
  }, []);

  const reportCount = useCallback((visible: number, total: number) => {
    setCount((current) =>
      (current.visible === visible && current.total === total ? current : { visible, total }));
  }, []);

  const closeCreate = useCallback(() => {
    setCreateTarget(null);
  }, []);

  const searchPlaceholder = SEARCH_PLACEHOLDER[activeTab];
  const search: AssetsHeaderSearch | undefined = searchPlaceholder === undefined
    ? undefined
    : { value: query, placeholder: t(searchPlaceholder), onChange: setQuery };

  const action: AssetsHeaderAction | undefined = isLibraryTab(activeTab)
    && (activeTab !== 'voice' || isSpeakerLibraryAvailable())
    ? {
      label: t(CREATE_LABEL[activeTab]),
      icon: activeTab === 'voice' ? <Mic size={13} /> : <Plus size={13} />,
      onClick: () => setCreateTarget(activeTab),
    }
    : undefined;
  const pendingTab = PENDING_TABS[activeTab];

  return (
    <div className="flex h-full w-full flex-col bg-[var(--ag-color-background,#F4F7FC)] text-[var(--ag-color-text-primary,#0A1B3D)]">
      <AssetsHeader
        activeTab={activeTab}
        setActiveTab={selectTab}
        onRefresh={refresh}
        {...(search === undefined ? {} : { search })}
        {...(searchPlaceholder === undefined ? {} : { count })}
        {...(action === undefined ? {} : { action })}
      />

      <div className="flex min-h-0 flex-1 flex-col">
        {activeTab === 'history' ? (
          <HistoryPanel
            key={`history-${refreshKey}`}
            query={query}
            onCountChange={reportCount}
          />
        ) : null}
        {activeTab === 'voice' ? (
          <SpeakerLibraryView
            key={`voice-${refreshKey}`}
            query={query}
            onCountChange={reportCount}
          />
        ) : null}
        {activeTab === 'character' ? (
          <LibraryView
            key={`character-${refreshKey}`}
            assetType="character"
            query={query}
            onCountChange={reportCount}
          />
        ) : null}
        {activeTab === 'prop' ? (
          <LibraryView
            key={`prop-${refreshKey}`}
            assetType="prop"
            query={query}
            onCountChange={reportCount}
          />
        ) : null}
        {activeTab === 'scene' ? (
          <LibraryView
            key={`scene-${refreshKey}`}
            assetType="scene"
            query={query}
            onCountChange={reportCount}
          />
        ) : null}
        {pendingTab !== undefined ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-icon-default,#5B6B88)]">
              <Hammer size={24} />
            </div>
            <p className="mt-2 text-sm font-semibold text-[var(--ag-color-text-primary,#0A1B3D)]">
              {t(pendingTab.title)}
            </p>
            <p className="max-w-md text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">
              {t(pendingTab.hint)}
            </p>
          </div>
        ) : null}
      </div>

      {createTarget === 'voice' ? (
        <CloneVoiceDialog
          isOpen
          onClose={closeCreate}
          onCloned={() => {
            closeCreate();
            refresh();
          }}
        />
      ) : null}
      {createTarget !== null && createTarget !== 'voice' ? (
        <EntityEditorDialog
          assetType={createTarget}
          isOpen
          onClose={closeCreate}
          onSaved={() => {
            closeCreate();
            refresh();
          }}
        />
      ) : null}
    </div>
  );
};
