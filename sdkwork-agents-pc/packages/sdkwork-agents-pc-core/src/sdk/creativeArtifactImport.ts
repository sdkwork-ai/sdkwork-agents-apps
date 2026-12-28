/**
 * Imports a direct media artifact URL into the caller's Drive/Assets catalog.
 *
 * Used for results produced outside the generations record pipeline (for
 * example opt-in built-in media tools) that only carry a provider URL. The
 * download is a plain media fetch without app credentials; the Drive upload
 * and Assets catalog create calls go through their generated SDK clients.
 */
import { uuid } from '@sdkwork/utils';

export type CreativeArtifactImportKind = 'image' | 'video' | 'audio';

export interface CreativeArtifactImportInput {
  url: string;
  kind: CreativeArtifactImportKind;
  title?: string;
}

export interface CreativeArtifactImportResult {
  assetId?: string;
}

function artifactContentType(
  kind: CreativeArtifactImportKind,
  contentType?: string | null,
): string {
  const normalized = (contentType ?? '').trim().toLowerCase();
  if (normalized && normalized !== 'application/octet-stream') return normalized;
  if (kind === 'video') return 'video/mp4';
  if (kind === 'audio') return 'audio/mpeg';
  return 'image/png';
}

function artifactFileExtension(
  kind: CreativeArtifactImportKind,
  contentType: string,
): string {
  if (contentType.includes('mp4')) return 'mp4';
  if (contentType.includes('webm')) return 'webm';
  if (contentType.includes('mpeg')) return 'mp3';
  if (contentType.includes('wav')) return 'wav';
  if (contentType.includes('png')) return 'png';
  if (contentType.includes('webp')) return 'webp';
  if (contentType.includes('jpeg') || contentType.includes('jpg')) return 'jpg';
  if (kind === 'video') return 'mp4';
  if (kind === 'audio') return 'mp3';
  return 'png';
}

export async function saveCreativeArtifactUrlToAssets(
  input: CreativeArtifactImportInput,
): Promise<CreativeArtifactImportResult> {
  const [driveModule, assetsModule] = await Promise.all([
    import('./driveUploadService'),
    import('./assetsAppSdkClient'),
  ]);
  const response = await fetch(input.url);
  if (!response.ok) {
    throw new Error(`Artifact download failed with HTTP ${response.status}.`);
  }
  const blob = await response.blob();
  const contentType = artifactContentType(input.kind, blob.type);
  const fileName = `creative-${input.kind}.${artifactFileExtension(input.kind, contentType)}`;
  const file = new File([blob], fileName, { type: contentType });
  const purpose = input.kind === 'image'
    ? 'agent-creative-image'
    : input.kind === 'video'
      ? 'agent-creative-video'
      : 'agent-creative-audio';
  const uploaded = await driveModule.agentsDriveUploadService.upload({
    file,
    purpose,
    resourceId: `creative-artifact:${uuid()}`,
  });
  const driveNodeId = uploaded.metadata.driveNodeId
    ?? /^drive:\/\/spaces\/[^/]+\/nodes\/([^/?#]+)$/u.exec(uploaded.uri)?.[1];
  if (!driveNodeId) {
    throw new Error('Drive upload did not return a node id for the artifact.');
  }
  const created = await assetsModule.getAssetsAppSdkClientWithSession().assets.create({
    driveNodeId,
    assetType: 'media',
    title: input.title?.trim() || fileName,
    source: 'sdkwork-agents-pc-creative',
  });
  return { assetId: created.assetId?.trim() || created.driveNodeId?.trim() };
}
