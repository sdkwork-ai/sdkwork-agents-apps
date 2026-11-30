/**
 * Card grid for one authored asset library (characters, props, scenes).
 *
 * Authority: `ASSET_SPEC.md` section 9.1: a card shows the cover slot, the
 * title, and the type-specific summary; character and prop cards also report
 * three-view completeness because an incomplete sheet blocks downstream use.
 */
import React from 'react';
import { Archive, Pencil } from 'lucide-react';
import { cn } from '@sdkwork/agents-pc-commons';

import { THREE_VIEW_ROLES, type LibraryAsset, type LibraryAssetType } from '../../types';
import { useDrivePreview } from './useDrivePreview';

const COVER_ROLES = ['cover', 'face', 'scene_image', 'three_view_front'];

function coverSlot(asset: LibraryAsset) {
  for (const role of COVER_ROLES) {
    const slot = asset.slots.find((candidate) => candidate.slot === role);
    if (slot !== undefined) return slot;
  }
  return undefined;
}

function profileText(asset: LibraryAsset): string {
  const { profile } = asset;
  const parts: string[] = [];
  const push = (value: unknown) => {
    if (typeof value === 'string' && value.trim() !== '') parts.push(value.trim());
  };
  push(profile.role);
  push(profile.gender);
  push(profile.ageRange);
  push(profile.category);
  push(profile.location);
  push(profile.timeOfDay);
  push(profile.style);
  if (parts.length === 0) push(profile.summary);
  return parts.join(' · ');
}

/** @returns how many of the three canonical views the asset carries. */
function threeViewCount(asset: LibraryAsset): number {
  return THREE_VIEW_ROLES.filter((role) =>
    asset.slots.some((slot) => slot.slot === role),
  ).length;
}

export interface LibraryCardProps {
  asset: LibraryAsset;
  assetType: LibraryAssetType;
  onEdit: (asset: LibraryAsset) => void;
  onArchive: (asset: LibraryAsset) => void;
}

export const LibraryCard: React.FC<LibraryCardProps> = ({ asset, assetType, onEdit, onArchive }) => {
  const cover = coverSlot(asset);
  const previewUrl = useDrivePreview(cover?.driveUri);
  const views = assetType === 'scene' ? 0 : threeViewCount(asset);
  const summary = profileText(asset);

  return (
    <li className="group relative flex flex-col overflow-hidden rounded-ag-lg bg-[var(--ag-color-surface,#FFFFFF)] shadow-[0_1px_2px_rgba(10,27,61,0.08)] transition-shadow hover:shadow-[0_4px_16px_rgba(10,27,61,0.12)]">
      <div className="relative aspect-square w-full overflow-hidden bg-[var(--ag-color-surface-muted,#EAF1FB)]">
        {previewUrl !== undefined ? (
          <img src={previewUrl} alt={asset.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-[var(--ag-color-text-tertiary,#8A97AD)]">
            暂无封面
          </div>
        )}
        {views > 0 ? (
          <span
            className={cn(
              'absolute left-2 top-2 rounded-ag-pill px-2 py-0.5 text-[11px] font-medium',
              views === 3
                ? 'bg-[var(--ag-color-success,#00B42A)]/90 text-white'
                : 'bg-black/55 text-white',
            )}
            title="三视图完成度"
          >
            三视图 {views}/3
          </span>
        ) : null}
        <div className="absolute inset-x-0 bottom-0 flex translate-y-1 justify-end gap-1 bg-gradient-to-t from-black/55 to-transparent p-2 opacity-0 transition-opacity group-hover:translate-y-0 group-hover:opacity-100">
          <button
            type="button"
            onClick={() => onEdit(asset)}
            aria-label={`编辑${asset.title}`}
            className="rounded-ag-pill bg-white/90 p-1.5 text-[var(--ag-color-text-primary,#0A1B3D)] hover:bg-white"
          >
            <Pencil size={13} />
          </button>
          <button
            type="button"
            onClick={() => onArchive(asset)}
            aria-label={`归档${asset.title}`}
            className="rounded-ag-pill bg-white/90 p-1.5 text-[var(--ag-color-danger,#F53F3F)] hover:bg-white"
          >
            <Archive size={13} />
          </button>
        </div>
      </div>
      <div className="flex flex-col gap-0.5 px-3 py-2.5">
        <p className="truncate text-sm font-medium text-[var(--ag-color-text-primary,#0A1B3D)]">
          {asset.title}
        </p>
        <p className="truncate text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">
          {summary === '' ? '未填写资料' : summary}
        </p>
      </div>
    </li>
  );
};

export interface LibraryGridProps {
  assets: LibraryAsset[];
  assetType: LibraryAssetType;
  onEdit: (asset: LibraryAsset) => void;
  onArchive: (asset: LibraryAsset) => void;
}

/** @returns the responsive card grid for one library page. */
export const LibraryGrid: React.FC<LibraryGridProps> = ({ assets, assetType, onEdit, onArchive }) => (
  <ul className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-4 px-6 pb-8">
    {assets.map((asset) => (
      <LibraryCard
        key={asset.id}
        asset={asset}
        assetType={assetType}
        onEdit={onEdit}
        onArchive={onArchive}
      />
    ))}
  </ul>
);
