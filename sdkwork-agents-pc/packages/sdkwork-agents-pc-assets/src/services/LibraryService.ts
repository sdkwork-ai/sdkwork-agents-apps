/**
 * Catalog access for the asset libraries.
 *
 * Authority: `ASSET_SPEC.md` sections 4, 6, and 8. Every read and write goes
 * through the composed assets app SDK; slot files go through the declared Drive
 * upload purposes. The service owns the tolerant mapping between generated
 * catalog DTOs and the library view model, so components never see wire shapes.
 */
import {
  getAssetsAppSdkClientWithSession,
  type AssetItem as CatalogAssetItem,
} from '@sdkwork/agents-pc-core/sdk/assetsAppSdkClient';
import { agentsDriveUploadService } from '@sdkwork/agents-pc-core/sdk/driveUploadService';

import type { LibraryAsset, LibraryAssetType, LibrarySlot } from '../types';

/** Slot role vocabulary shared with the catalog contract. */
export type LibrarySlotRole =
  | 'cover'
  | 'face'
  | 'three_view_front'
  | 'three_view_side'
  | 'three_view_back'
  | 'costume'
  | 'reference'
  | 'scene_image'
  | 'sample'
  | 'preview';

/** One slot requested by an editor. */
export interface LibrarySlotInput {
  slot: LibrarySlotRole;
  driveNodeId: string;
  label?: string;
}

/** One uploaded library file, ready to become a slot. */
export interface LibraryUpload {
  driveNodeId: string;
  driveUri: string;
  previewUrl?: string;
}

/** Fields an editor submits for a library entity. */
export interface LibraryAssetInput {
  assetType: LibraryAssetType;
  title: string;
  description?: string;
  profile: Record<string, unknown>;
  slots: LibrarySlotInput[];
}

/** One page of a library. */
export interface LibraryPage {
  items: LibraryAsset[];
  nextCursor?: string;
}

/** Structural shape of one catalog slot reference returned by the SDK. */
interface CatalogSlotRef {
  slot: string;
  driveNodeId: string;
  driveUri: string;
  label?: string;
}

function toLibrarySlot(slot: CatalogSlotRef): LibrarySlot {
  return {
    slot: slot.slot,
    driveNodeId: slot.driveNodeId,
    driveUri: slot.driveUri,
    ...(slot.label === undefined ? {} : { label: slot.label }),
  };
}

function toLibraryAsset(item: CatalogAssetItem): LibraryAsset {
  const slots = (item.slots ?? []).map(toLibrarySlot);
  return {
    id: item.assetId,
    title: item.title,
    ...(item.description === undefined ? {} : { description: item.description }),
    assetType: (item.assetType ?? 'media') as LibraryAssetType,
    profile: item.profile ?? {},
    slots,
    lifecycleStatus: item.lifecycleStatus,
    updatedAt: item.updatedAt,
  };
}

/**
 * Builds the stable application resource id an upload is attributed to.
 *
 * @param assetType - library receiving the file.
 * @param draftId - editor session id, or the edited asset id.
 * @returns the upload attribution id.
 */
export function libraryUploadResourceId(assetType: LibraryAssetType, draftId: string): string {
  return `asset-library:${assetType}:${draftId}`;
}

export class LibraryService {
  constructor(
    private readonly getClient: () => ReturnType<typeof getAssetsAppSdkClientWithSession> =
      getAssetsAppSdkClientWithSession,
  ) {}

  /**
   * Reads one page of one library.
   * @param assetType - library to read.
   * @param pageSize - requested page size.
   * @param cursor - continuation cursor from a previous page.
   * @returns the projected page.
   */
  async listLibrary(
    assetType: LibraryAssetType,
    pageSize = 50,
    cursor?: string,
  ): Promise<LibraryPage> {
    const page = await this.getClient().assets.list({
      assetType,
      pageSize,
      ...(cursor === undefined ? {} : { cursor }),
    });
    const items = (page.items ?? [])
      .map(toLibraryAsset)
      .filter((asset) => asset.lifecycleStatus === 'active');
    const nextCursor = page.pageInfo.nextCursor ?? undefined;
    return { items, ...(nextCursor === undefined ? {} : { nextCursor }) };
  }

  /**
   * Creates one library entity.
   * @param input - validated editor input.
   * @returns the created library asset.
   */
  async createLibraryAsset(input: LibraryAssetInput): Promise<LibraryAsset> {
    const created = await this.getClient().assets.create({
      assetType: input.assetType,
      virtualReference: { title: input.title },
      title: input.title,
      ...(input.description === undefined ? {} : { description: input.description }),
      profile: input.profile,
      slots: input.slots,
    });
    return toLibraryAsset(created);
  }

  /**
   * Replaces the editable fields of one library entity.
   * @param assetId - catalog asset id (also the Drive node id).
   * @param input - validated editor input.
   * @returns the updated library asset.
   */
  async updateLibraryAsset(assetId: string, input: LibraryAssetInput): Promise<LibraryAsset> {
    const updated = await this.getClient().assets.update(assetId, {
      title: input.title,
      ...(input.description === undefined ? {} : { description: input.description }),
      assetType: input.assetType,
      profile: input.profile,
      slots: input.slots,
    });
    return toLibraryAsset(updated);
  }

  /**
   * Archives one library entity, keeping the row out of the active library.
   * @param assetId - catalog asset id.
   * @param reason - operator-facing reason recorded with the archive.
   */
  async archiveLibraryAsset(assetId: string, reason: string): Promise<void> {
    await this.getClient().assets.archive(assetId, { reason });
  }

  /**
   * Reads one library entity.
   * @param assetId - catalog asset id.
   * @returns the projected asset.
   */
  async getLibraryAsset(assetId: string): Promise<LibraryAsset> {
    return toLibraryAsset(await this.getClient().assets.retrieve(assetId));
  }

  /**
   * Uploads one library file through the declared Drive image purpose.
   * @param file - selected image.
   * @param resourceId - upload attribution id from {@link libraryUploadResourceId}.
   * @returns the uploaded slot identity.
   */
  async uploadImageSlot(file: File, resourceId: string): Promise<LibraryUpload> {
    const media = await agentsDriveUploadService.upload({
      file,
      purpose: 'agent-creative-image',
      resourceId,
    });
    return {
      driveNodeId: media.metadata.driveNodeId ?? extractNodeId(media.uri),
      driveUri: media.uri,
      ...(media.url === undefined ? {} : { previewUrl: media.url }),
    };
  }

  /**
   * Resolves a renderable preview for a canonical Drive URI.
   * @param driveUri - `drive://spaces/{spaceId}/nodes/{nodeId}`.
   * @returns the signed download URL.
   */
  async resolvePreview(driveUri: string): Promise<string> {
    return agentsDriveUploadService.resolvePreviewUrl(driveUri);
  }
}

/** @param driveUri - canonical Drive URI. @returns the trailing node id. */
export function extractNodeId(driveUri: string): string {
  const match = /^drive:\/\/spaces\/[^/]+\/nodes\/([^/?#]+)$/u.exec(driveUri.trim());
  return match === null ? driveUri : decodeURIComponent(match[1]);
}

export const libraryService = new LibraryService();
