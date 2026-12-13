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

import { t, tAssetsType, type AgentsPcAssetsMessageKey } from '../i18n';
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

const TYPE_EMPTY_HINT: Record<Exclude<LibraryAssetType, 'voice'>, AgentsPcAssetsMessageKey> = {
  character: 'agents.assets.library.emptyHint.character',
  prop: 'agents.assets.library.emptyHint.prop',
  scene: 'agents.assets.library.emptyHint.scene',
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
  const typeLabel = tAssetsType(assetType);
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
      setError(loadError instanceof Error
        ? loadError.message
        : t('agents.assets.library.loadFailed', { type: typeLabel }));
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
    if (!window.confirm(t('agents.assets.library.archive.confirm', { type: typeLabel, title: asset.title }))) return;
    try {
      await libraryService.archiveLibraryAsset(asset.id, `${assetType} archived from library`);
      setAssets((current) => current.filter((entry) => entry.id !== asset.id));
      toast(t('agents.assets.library.archive.done', { type: typeLabel }), 'success');
    } catch (archiveError) {
      toast(
        archiveError instanceof Error
          ? archiveError.message
          : t('agents.assets.library.archive.failed'),
        'error',
      );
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
      {loading ? <LibraryLoadingState label={t('agents.assets.library.loading', { type: typeLabel })} /> : null}
      {error !== null ? <LibraryErrorState message={error} onRetry={() => void load()} /> : null}

      {!loading && error === null && assets.length === 0 ? (
        <LibraryEmptyState
          title={t('agents.assets.library.empty.title', { type: typeLabel })}
          hint={t(TYPE_EMPTY_HINT[assetType])}
        />
      ) : null}

      {!loading && error === null && assets.length > 0 && visibleAssets.length === 0 ? (
        <LibraryEmptyState
          title={t('agents.assets.library.noMatch.title')}
          hint={t('agents.assets.library.noMatch.hint')}
        />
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
