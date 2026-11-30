/**
 * Authored asset library view (characters, props, scenes).
 *
 * Authority: `ASSET_SPEC.md` sections 6 and 9. One view instance serves one
 * catalog `assetType`: it lists the library, creates an entity, edits its
 * profile and slot set, and archives it after confirmation.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from '@sdkwork/agents-pc-commons';

import { libraryService } from '../services/LibraryService';
import type { LibraryAsset, LibraryAssetType } from '../types';
import { EntityEditorDialog } from '../components/library/EntityEditorDialog';
import { LibraryGrid } from '../components/library/LibraryGrid';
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

const TYPE_HINT: Record<Exclude<LibraryAssetType, 'voice'>, string> = {
  character: '上传人脸图与三视图，补充人物资料与服装，后续可直接用于视频生成。',
  prop: '上传道具三视图与封面，记录材质与比例，保证在镜头中的一致性。',
  scene: '上传场景主图，记录时间、天气与年代，形成可复用的场景库。',
};

export interface LibraryViewProps {
  assetType: Exclude<LibraryAssetType, 'voice'>;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ assetType }) => {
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

  const openCreate = () => {
    setEditing(undefined);
    setEditorOpen(true);
  };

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
      <div className="flex items-center justify-between px-6 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ag-color-text-primary,#0A1B3D)]">
            {assetType === 'character' ? '我的角色' : TYPE_LABEL[assetType]}
            <span className="ml-2 text-xs font-normal text-[var(--ag-color-text-tertiary,#8A97AD)]">
              {assets.length} 个
            </span>
          </h2>
          <p className="text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">
            {TYPE_HINT[assetType]}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="flex items-center gap-1.5 rounded-ag-md bg-[var(--ag-color-primary,#165DFF)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--ag-color-primary-hover,#4080FF)]"
        >
          <Plus size={13} />
          新建{TYPE_LABEL[assetType]}
        </button>
      </div>

      {loading ? <LibraryLoadingState label={`${TYPE_LABEL[assetType]}加载中…`} /> : null}
      {error !== null ? <LibraryErrorState message={error} onRetry={() => void load()} /> : null}

      {!loading && error === null && assets.length === 0 ? (
        <LibraryEmptyState
          title={`还没有${TYPE_LABEL[assetType]}`}
          hint={TYPE_HINT[assetType]}
          actionLabel={`新建${TYPE_LABEL[assetType]}`}
          onAction={openCreate}
        />
      ) : null}

      {!loading && assets.length > 0 ? (
        <div className="flex-1 overflow-y-auto">
          <LibraryGrid
            assets={assets}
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
