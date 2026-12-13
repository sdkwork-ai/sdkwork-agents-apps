/**
 * Generation history panel (生成历史).
 *
 * Authority: `ASSET_SPEC.md` section 9.1. The history tab reads `media` assets
 * only: authored library entities are reachable through their own libraries and
 * must not leak into the generation gallery. The assets header owns the search
 * field; this panel filters the loaded groups and reports the visible count.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { HelpCircle, Inbox } from 'lucide-react';

import { matchesAssetQuery } from '../search';
import { AssetDetailModal, type AssetItem } from '../components/AssetDetailModal';
import { AssetsFilter } from '../components/AssetsFilter';
import { AssetsGrid } from '../components/AssetsGrid';
import { AssetsService } from '../services/AssetsService';
import { t } from '../i18n';

type MediaFilter = 'image' | 'video' | 'audio' | 'document';

export interface HistoryPanelProps {
  /** Header filter query; a blank query shows every generated item. */
  query: string;
  /**
   * @param visible - items the current query leaves visible.
   * @param total - items loaded for the active media filter.
   */
  onCountChange: (visible: number, total: number) => void;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({ query, onCountChange }) => {
  const [activeFilter, setActiveFilter] = useState<MediaFilter>('image');
  const [groups, setGroups] = useState<{ date: string; items: AssetItem[] }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<AssetItem | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setGroups(await AssetsService.getAssetGroups(activeFilter));
    } catch (error) {
      console.error('Failed to load asset groups', error);
      setGroups([]);
      setLoadError(t('agents.assets.history.loadFailed'));
    } finally {
      setIsLoading(false);
    }
  }, [activeFilter]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    AssetsService.getAssetGroups(activeFilter)
      .then((nextGroups) => {
        if (!cancelled) setGroups(nextGroups);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error('Failed to load asset groups', error);
        setGroups([]);
        setLoadError(t('agents.assets.history.loadFailed'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeFilter]);

  const allItems = useMemo(() => groups.flatMap((group) => group.items), [groups]);
  const visibleGroups = useMemo(
    () => groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => matchesAssetQuery(query, [item.prompt, item.model])),
      }))
      .filter((group) => group.items.length > 0),
    [groups, query],
  );
  const visibleItems = useMemo(
    () => visibleGroups.flatMap((group) => group.items),
    [visibleGroups],
  );

  useEffect(() => {
    onCountChange(visibleItems.length, allItems.length);
  }, [allItems.length, onCountChange, visibleItems.length]);

  const currentIndex = selectedItem ? visibleItems.findIndex((item) => item.id === selectedItem.id) : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < visibleItems.length - 1;

  return (
    <section className="relative flex flex-1 flex-col overflow-hidden">
      <AssetsFilter activeFilter={activeFilter} setActiveFilter={setActiveFilter} />

      {loadError !== null ? (
        <div className="mx-6 mb-4 flex items-center justify-between gap-3 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <span>{loadError}</span>
          <button type="button" onClick={() => void load()} className="text-xs font-medium underline">
            {t('agents.assets.history.retry')}
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-500 dark:text-[#B4B7BE]">{t('agents.assets.history.loading')}</div>
      ) : loadError === null && allItems.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-200/70 text-zinc-400 dark:bg-zinc-800/70 dark:text-zinc-500">
            <Inbox size={26} />
          </div>
          <p className="mt-2 text-sm font-semibold text-zinc-800 dark:text-white">{t('agents.assets.history.empty.title')}</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t('agents.assets.history.empty.hint')}
          </p>
        </div>
      ) : loadError === null && visibleItems.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-200/70 text-zinc-400 dark:bg-zinc-800/70 dark:text-zinc-500">
            <Inbox size={26} />
          </div>
          <p className="mt-2 text-sm font-semibold text-zinc-800 dark:text-white">{t('agents.assets.history.noMatch.title')}</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t('agents.assets.history.noMatch.hint')}</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          <AssetsGrid
            groups={visibleGroups}
            activeFilter={activeFilter}
            onItemClick={(item) => {
              setSelectedItem(item);
              setIsDetailOpen(true);
            }}
          />
        </div>
      )}

      <button
        type="button"
        aria-label={t('agents.assets.history.help')}
        className="absolute bottom-6 right-6 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-icon-default,#5B6B88)] transition-colors hover:bg-[var(--ag-color-surface-strong,#DCE8F9)] hover:text-[var(--ag-color-icon-strong,#0A1B3D)]"
      >
        <HelpCircle size={16} />
      </button>

      <AssetDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        currentItem={selectedItem}
        onPrev={() => {
          if (hasPrev) setSelectedItem(visibleItems[currentIndex - 1] ?? null);
        }}
        onNext={() => {
          if (hasNext) setSelectedItem(visibleItems[currentIndex + 1] ?? null);
        }}
        hasPrev={hasPrev}
        hasNext={hasNext}
      />
    </section>
  );
};
