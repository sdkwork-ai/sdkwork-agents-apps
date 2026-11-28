/**
 * Agent installation archive: validation, formatting and the one upload path.
 *
 * A local-execution agent *is* its archive, and three surfaces need the same
 * four rules about it — the create flow's upload step, the admin package editor
 * and both persistence transports. Keeping them here means:
 *
 * - one size/format rule (a validation fix cannot miss a surface),
 * - one checksum computation (the archive is hashed exactly once per upload),
 * - one Drive upload + descriptor assembly (the catalog archive reference and
 *   entrypoint come from the engine, the upload contributes locator/size/hash).
 *
 * This module is not part of the UI-free root entry: it imports the core Drive
 * upload wrapper, so consumers that only need contracts keep a lean bundle.
 */

import { sha256Hex } from '@sdkwork/agents-pc-commons';
import {
  buildLocalArchiveDistribution,
  type AgentArchiveDistribution,
} from '@sdkwork/agents-pc-core/domain/agentRuntimeCatalog';
import { agentsDriveUploadService } from '@sdkwork/agents-pc-core/sdk/driveUploadService';

const MEBIBYTE = 1024 * 1024;

/** Largest archive the platform accepts for an agent package. */
export const AGENT_ARCHIVE_MAX_BYTES = 512 * MEBIBYTE;

/** `accept` attribute of an archive file input. */
export const AGENT_ARCHIVE_ACCEPT = '.zip,application/zip,application/x-zip-compressed';

/** True when the file is a non-empty zip within the size limit. */
export function isAgentArchiveFile(file: Pick<File, 'name' | 'size'>): boolean {
  return /\.zip$/iu.test(file.name) && file.size > 0 && file.size <= AGENT_ARCHIVE_MAX_BYTES;
}

function formatBytes(bytes: number): string {
  return bytes >= MEBIBYTE
    ? `${(bytes / MEBIBYTE).toFixed(1)} MiB`
    : `${Math.max(1, Math.round(bytes / 1024))} KiB`;
}

/**
 * Human-readable archive size, or `null` when no size is recorded.
 *
 * Accepts the wire form (`sizeBytes` is a decimal string on the record) and the
 * browser form (a `File.size` number).
 */
export function formatAgentArchiveSize(sizeBytes: string | number | undefined): string | null {
  if (sizeBytes === undefined || sizeBytes === '') return null;
  const bytes = typeof sizeBytes === 'number' ? sizeBytes : Number(sizeBytes);
  if (!Number.isFinite(bytes) || bytes <= 0) return null;
  return formatBytes(bytes);
}

export interface UploadAgentArchiveInput {
  file: File;
  /** Stable agent id the Drive upload is declared against. */
  agentId: string;
  /**
   * Harness engine of the agent. The returned descriptor carries that engine's
   * catalog archive reference and entrypoint; omit it when the caller merges an
   * engine-specific base itself (the create flow does).
   */
  engineId?: string;
  onProgress?(ratio: number): void;
}

/**
 * Uploads one agent archive and returns its distribution descriptor.
 *
 * The SHA-256 is computed here — once — so no caller has to hash the same file
 * again after the upload.
 */
export async function uploadAgentArchive({
  file,
  agentId,
  engineId,
  onProgress,
}: UploadAgentArchiveInput): Promise<AgentArchiveDistribution> {
  const media = await agentsDriveUploadService.upload({
    file,
    purpose: 'agent-package',
    resourceId: agentId,
    onProgress: (progress) => {
      const total = progress.totalBytes || file.size || 1;
      onProgress?.(Math.min(1, progress.uploadedBytes / total));
    },
  });
  return {
    ...buildLocalArchiveDistribution(engineId),
    driveUri: media.uri,
    fileName: media.fileName,
    sizeBytes: media.sizeBytes,
    checksum: await sha256Hex(file),
  };
}
