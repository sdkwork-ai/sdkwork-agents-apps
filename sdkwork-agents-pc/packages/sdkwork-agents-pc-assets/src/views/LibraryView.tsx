/**
 * Authored asset library panel (characters, props, scenes).
 *
 * Authority: `ASSET_SPEC.md` sections 6 and 9. One instance serves one catalog
 * `assetType`: it filters and lists the library, edits an entity's profile and
 * slot set, and archives it after confirmation. Creation lives in the assets
 * header toolbar, which owns the shared create dialog.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from '@sdkwork/agents-pc-commons';

import { libraryService } from '../services/LibraryService';
import type { LibraryAsset, LibraryAssetType } from '../types';
import { EntityEditorDialog } from '../components/library/EntityEditorDialog';
import { LibraryGrid } from '../components/library/LibraryGrid';
import { libraryAssetMatches } from '../components/library/librarySummary';
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryLoadingState,
} from '../components/library/LibraryStates';

const TYPE_LABEL: Record<Exclude<LibraryAssetType, 'voice'>, string> = {
  character: '角色',
  prop: '道具',
  scene: '场景',
};

const TYPE_EMPTY_HINT: Record<Exclude<LibraryAssetType, 'voice'>, string> = {
  character: '新建角色后，可在这里维护人物资料与三视图。',
  prop: '新建道具后，可在这里维护材质、比例与三视图。',
  scene: '新建场景后，可在这里维护时间、天气与场景主图。',
};

export interface LibraryViewProps {
  assetType: Exclude<LibraryAssetType, 'voice'>;
  /** Header filter query; a blank query shows every entity. */
  query: string;
  /**
   * @param visible - entities the current query leaves visible.
   * @param total - entities loaded for this library.
   */
  onCountChange: (visible: number, total: number) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ assetType, query, onCountChange }) => {
  const [assets, setAssets] = useState<LibraryAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<LibraryAsset | undefined>(undefined);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await libraryService.listLibrary(assetType, 100);
      setAssets(page.items);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : `${TYPE_LABEL[assetType]}加载失败`);
    } finally {
      setLoading(false);
    }
  }, [assetType]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleAssets = useMemo(
    () => assets.filter((asset) => libraryAssetMatches(asset, query)),
    [assets, query],
  );

  useEffect(() => {
    onCountChange(visibleAssets.length, assets.length);
  }, [assets.length, onCountChange, visibleAssets.length]);

  const openEdit = (asset: LibraryAsset) => {
    setEditing(asset);
    setEditorOpen(true);
  };

  const handleArchive = async (asset: LibraryAsset) => {
    if (!window.confirm(`确定归档${TYPE_LABEL[assetType]}「${asset.title}」吗？`)) return;
    try {
      await libraryService.archiveLibraryAsset(asset.id, `${assetType} archived from library`);
      setAssets((current) => current.filter((entry) => entry.id !== asset.id));
      toast(`${TYPE_LABEL[assetType]}已归档`, 'success');
    } catch (archiveError) {
      toast(archiveError instanceof Error ? archiveError.message : '归档失败', 'error');
    }
  };

  const handleSaved = (saved: LibraryAsset) => {
    setAssets((current) => {
      const exists = current.some((entry) => entry.id === saved.id);
      return exists
        ? current.map((entry) => (entry.id === saved.id ? saved : entry))
        : [saved, ...current];
    });
  };

  return (
    <section className="flex flex-1 flex-col overflow-hidden">
      {loading ? <LibraryLoadingState label={`${TYPE_LABEL[assetType]}加载中…`} /> : null}
      {error !== null ? <LibraryErrorState message={error} onRetry={() => void load()} /> : null}

      {!loading && error === null && assets.length === 0 ? (
        <LibraryEmptyState
          title={`还没有${TYPE_LABEL[assetType]}`}
          hint={TYPE_EMPTY_HINT[assetType]}
        />
      ) : null}

      {!loading && error === null && assets.length > 0 && visibleAssets.length === 0 ? (
        <LibraryEmptyState title="没有匹配的结果" hint="换个关键词试试。" />
      ) : null}

      {!loading && visibleAssets.length > 0 ? (
        <div className="flex-1 overflow-y-auto">
          <LibraryGrid
            assets={visibleAssets}
            assetType={assetType}
            onEdit={openEdit}
            onArchive={(asset) => void handleArchive(asset)}
          />
        </div>
      ) : null}

      {editorOpen ? (
        <EntityEditorDialog
          assetType={assetType}
          {...(editing === undefined ? {} : { asset: editing })}
          isOpen={editorOpen}
          onClose={() => setEditorOpen(false)}
          onSaved={handleSaved}
        />
      ) : null}
    </section>
  );
};
