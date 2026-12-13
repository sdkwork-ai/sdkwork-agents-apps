/**
 * Shared view types for the asset workbench surface.
 *
 * Authority: `ASSET_SPEC.md` sections 3, 4, 6, and 9. The catalog is the only
 * source of library data; these types are the presentation projection of one
 * `assetType` library plus the tab model that hosts the libraries.
 */
import { t } from './i18n';

/** Every tab the assets surface can render. */
export type AssetsTabId =
  | 'history'
  | 'voice'
  | 'character'
  | 'prop'
  | 'scene'
  | 'subject'
  | 'canvas';

/** An authored asset library backed by the global asset catalog. */
export type LibraryAssetType = 'voice' | 'character' | 'prop' | 'scene';

/** One catalog slot reference resolved to a renderable file. */
export interface LibrarySlot {
  slot: string;
  driveNodeId: string;
  driveUri: string;
  label?: string;
}

/** One catalog asset projected for a library card or editor. */
export interface LibraryAsset {
  id: string;
  title: string;
  description?: string;
  assetType: LibraryAssetType;
  profile: Record<string, unknown>;
  slots: LibrarySlot[];
  lifecycleStatus: string;
  updatedAt: string;
}

/** A tab descriptor: id plus the Chinese label rendered in the header. */
export interface AssetsTabDescriptor {
  id: AssetsTabId;
  readonly label: string;
}

/**
 * Documented tab order (`ASSET_SPEC.md` section 9.1): generation history, then
 * the four libraries, then the pre-existing workbench tabs.
 */
export const ASSETS_TABS: readonly AssetsTabDescriptor[] = [
  { id: 'history', get label(): string { return t('agents.assets.tab.history'); } },
  { id: 'voice', get label(): string { return t('agents.assets.tab.voice'); } },
  { id: 'character', get label(): string { return t('agents.assets.tab.character'); } },
  { id: 'prop', get label(): string { return t('agents.assets.tab.prop'); } },
  { id: 'scene', get label(): string { return t('agents.assets.tab.scene'); } },
  { id: 'subject', get label(): string { return t('agents.assets.tab.subject'); } },
  { id: 'canvas', get label(): string { return t('agents.assets.tab.canvas'); } },
];

/** Libraries that create and edit catalog entities rather than media. */
export const LIBRARY_TABS: readonly LibraryAssetType[] = ['voice', 'character', 'prop', 'scene'];

/** Canonical slot roles used by the three-view sheet. */
export const THREE_VIEW_ROLES = ['three_view_front', 'three_view_side', 'three_view_back'] as const;

/** @param tab - candidate tab id. @returns the tab descriptor when known. */
export function findAssetsTab(tab: AssetsTabId): AssetsTabDescriptor | undefined {
  return ASSETS_TABS.find((entry) => entry.id === tab);
}

/** @param value - catalog asset type. @returns whether it is an authored library. */
export function isLibraryAssetType(value: string): value is LibraryAssetType {
  return (LIBRARY_TABS as readonly string[]).includes(value);
}
