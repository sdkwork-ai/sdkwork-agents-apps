/**
 * Generation history panel (生成历史).
 *
 * Authority: `ASSET_SPEC.md` section 9.1. The history tab reads `media` assets
 * only: authored library entities are reachable through their own libraries and
 * must not leak into the generation gallery.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { HelpCircle, Inbox } from 'lucide-react';

import { AssetDetailModal, type AssetItem } from '../components/AssetDetailModal';
import { AssetsFilter } from '../components/AssetsFilter';
import { AssetsGrid } from '../components/AssetsGrid';
import { AssetsService } from '../services/AssetsService';

type MediaFilter = 'image' | 'video' | 'audio' | 'document';

export const HistoryPanel: React.FC = () => {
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
      setLoadError('资产加载失败，请确认资产服务可用后重试');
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
        setLoadError('资产加载失败，请确认资产服务可用后重试');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeFilter]);

  const allItems = groups.flatMap((group) => group.items);
  const currentIndex = selectedItem ? allItems.findIndex((item) => item.id === selectedItem.id) : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < allItems.length - 1;

  return (
    <section className="relative flex flex-1 flex-col overflow-hidden">
      <AssetsFilter activeFilter={activeFilter} setActiveFilter={setActiveFilter} />

      {loadError !== null ? (
        <div className="mx-6 mb-4 flex items-center justify-between gap-3 rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <span>{loadError}</span>
          <button type="button" onClick={() => void load()} className="text-xs font-medium underline">
            重试
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">加载中...</div>
      ) : loadError === null && allItems.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-200/70 text-zinc-400 dark:bg-zinc-800/70 dark:text-zinc-500">
            <Inbox size={26} />
          </div>
          <p className="mt-2 text-sm font-semibold text-zinc-800 dark:text-white">暂无资产</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            生成的图片、视频、音频与文档会按时间显示在这里
          </p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          <AssetsGrid
            groups={groups}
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
        aria-label="资产帮助"
        className="absolute bottom-6 right-6 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-icon-default,#5B6B88)] transition-colors hover:bg-[var(--ag-color-surface-strong,#DCE8F9)] hover:text-[var(--ag-color-icon-strong,#0A1B3D)]"
      >
        <HelpCircle size={16} />
      </button>

      <AssetDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        currentItem={selectedItem}
        onPrev={() => {
          if (hasPrev) setSelectedItem(allItems[currentIndex - 1]);
        }}
        onNext={() => {
          if (hasNext) setSelectedItem(allItems[currentIndex + 1]);
        }}
        hasPrev={hasPrev}
        hasNext={hasNext}
      />
    </section>
  );
};
