import type {
  GenerationMediaResult,
  GenerationRecord,
} from '@sdkwork/agents-pc-core/sdk/generationsService';
import {
  getAgentGenerationPort,
  type AgentGenerationArtifact,
  type AgentGenerationRunner,
  type AgentGenerationUpdate,
} from '@sdkwork/agents-pc-core/sdk/agentGenerationPort';
import {
  getCreativeAgentHistoryPort,
  type CreativeAgentHistorySession,
  type CreativeAgentHistoryTurn,
} from '@sdkwork/agents-pc-core/sdk/creativeAgentHistoryPort';
import {
  resolveCreativeCreationType,
} from '@sdkwork/agents-pc-core/sdk/creationTypes';
import { creativeModelCatalogService, resolveCreativeDispatch } from '@sdkwork/agents-pc-commons';
import {
  readAccountScopedItem,
  removeAccountScopedItem,
  writeAccountScopedItem,
} from '@sdkwork/agents-pc-core/session';
import { uuid } from '@sdkwork/utils';

import {
  readCreativeResultExpiresAt,
  type CreativeMediaItem,
  type CreativeMessage,
  type CreativeSession,
} from '../types';
import { creativeModeLabel, resolveCreativeMode } from '../presentation';
import { translateCreativeText } from '../i18n';

async function loadGenerationsService() {
  const { agentsGenerationsService } = await import(
    '@sdkwork/agents-pc-core/sdk/generationsService'
  );
  return agentsGenerationsService;
}

/**
 * Composer mode of a record.
 *
 * The wire carries a modality and an operation, neither of which is always the
 * composer's id: sound effects arrive as `sound_effects` (composer `sfx`),
 * digital-human and motion turns can arrive as `video` + their operation. The
 * previous mapping returned the raw modality, so a sound-effect turn showed an
 * unknown mode and its retry was rejected as "not a generation type".
 */
function toMode(record: GenerationRecord): string {
  return resolveCreativeMode(record.modality, record.operationType);
}

function toModelInfo(record: GenerationRecord): string {
  const provider = record.sourceProvider?.trim();
  if (provider) return provider;
  return `SDKWork ${creativeModeLabel(record.modality, record.operationType)}`;
}

function toProgress(record: GenerationRecord): number {
  if (record.status === 'succeeded') return 100;
  if (record.status === 'running') return 67;
  return 29;
}

/**
 * Honest stage label for the progress card. The backend record carries a
 * status, not a percentage — the previous 29/67/100 numbers implied a progress
 * the wire never provided, so the card shows the real stage instead.
 */
function toStageLabel(record: GenerationRecord, mode: string): string {
  if (record.status === 'queued') return translateCreativeText('agents.creative.service.queued');
  if (record.status === 'requires_action') {
    return translateCreativeText('agents.creative.service.awaitingConfirmation');
  }
  switch (mode) {
    case 'image':
    case 'agent':
      return translateCreativeText('agents.creative.service.imageProgress');
    case 'video':
    case 'digital_human':
    case 'action':
      return translateCreativeText('agents.creative.service.videoProgress');
    case 'music':
      return translateCreativeText('agents.creative.service.musicProgress');
    case 'voice':
      return translateCreativeText('agents.creative.service.voiceProgress');
    case 'sfx':
      return translateCreativeText('agents.creative.service.sfxProgress');
    default:
      return translateCreativeText('agents.creative.service.generating');
  }
}

function toAssistantMessage(
  record: GenerationRecord,
  media: readonly GenerationMediaResult[],
  messageId = record.id,
  prompt = record.promptPreview || record.operationType,
  settings?: Record<string, unknown>,
): CreativeMessage {
  const mode = toMode(record);
  const imageUrls = media.filter((item) => item.kind === 'image').map((item) => item.url);
  const videoUrls = media.filter((item) => item.kind === 'video').map((item) => item.url);
  const audioUrls = media.filter((item) => item.kind === 'audio').map((item) => item.url);
  // A reloaded failed/canceled record must render as a terminal failure, not
  // as an eternal loading card.
  const failed = record.status === 'failed' || record.status === 'canceled';
  return {
    id: messageId,
    role: 'assistant',
    text: prompt,
    createdAt: record.createdAt,
    stage: record.status === 'succeeded' ? 'completed' : failed ? 'failed' : 'loading',
    errorText: failed
      ? record.status === 'canceled'
        ? translateCreativeText('agents.creative.service.canceled')
        : translateCreativeText('agents.creative.service.failed')
      : undefined,
    progress: toProgress(record),
    mode,
    operationType: record.operationType,
    modelInfo: toModelInfo(record),
    // Ordered results: the per-kind arrays below lose the vendor order and
    // only ever rendered images, so video and audio turns looked empty.
    media: media
      .filter((item) => Boolean(item.url))
      .map((item) => ({ kind: item.kind, url: item.url })),
    imageUrl: imageUrls[0],
    imageUrls,
    videoUrl: videoUrls[0],
    videoUrls,
    audioUrl: audioUrls[0],
    audioUrls,
    // The record id and each result's catalog state let the completed card
    // show "saved to assets" and offer a manual save for results the server
    // auto-save could not persist.
    generationId: record.id,
    ...(settings && Object.keys(settings).length > 0 ? { settings } : {}),
    results: media.map((item) => {
      const expiresAt = readCreativeResultExpiresAt(item.generationResult);
      return {
        resultId: item.generationResult.id,
        kind: item.kind,
        ...(item.generationResult.assetId?.trim()
          ? { assetId: item.generationResult.assetId.trim() }
          : {}),
        ...(expiresAt ? { expiresAt } : {}),
      };
    }),
  };
}

/**
 * Caller-provided generation dispatch options. `commandParameters` lands in the
 * generations command `parameters` object (vendor routing, generation config,
 * reference media); `commandInputAssetIds` carries Drive node ids for surfaces
 * that resolve assets server-side; `previewImageUrl` is the first reference
 * upload, echoed on the pending card so the user sees what the command is
 * generating from.
 */
export interface CreativeGenerationOptions {
  hasReferenceImages?: boolean;
  /**
   * Command-plane prompt when it differs from the display prompt (for example
   * lyrics-only music or audio-only avatar turns where the card shows a label).
   * Omitted keeps the passed prompt.
   */
  commandPrompt?: string;
  /**
   * Precise generation mode resolved from the selected model's catalog profile
   * (`reference_to_video`, `start_end_frame`, ...). The app API routes by
   * operation, so this rides `parameters.generationMode` and lets the vendor
   * adapter pick the matching surface.
   */
  generationMode?: string;
  commandParameters?: Record<string, unknown>;
  commandInputAssetIds?: string[];
  previewImageUrl?: string;
  /** Conversation grouping key of the active creative session. */
  conversationId?: string;
  /** Agent-mode orchestration model id (`parameters.agentModel`). */
  agentLlmModel?: string;
  /** Media models the agent may use for image generation. */
  agentImageModels?: string[];
  /** Media models the agent may use for video generation. */
  agentVideoModels?: string[];
  /** Composer snapshot to retain on the turn for an exact regenerate / agent runner. */
  replaySettings?: Record<string, unknown>;
}

/** Drop blank entries so absent settings never widen the command payload. */
function compactCreativeCommandParameters(
  record: Record<string, unknown>,
): Record<string, unknown> | undefined {
  const compacted = Object.fromEntries(
    Object.entries(record).filter(([, value]) => (
      value !== undefined
      && value !== null
      && (!(Array.isArray(value)) || value.length > 0)
      && (!(typeof value === 'string') || value.trim().length > 0)
      && (!(typeof value === 'object') || Object.keys(value as Record<string, unknown>).length > 0)
    )),
  );
  return Object.keys(compacted).length > 0 ? compacted : undefined;
}

/**
 * Media view of an agent turn's artifacts.
 *
 * The conversation renders the ordered `media` list; the per-family arrays
 * stay for callers that only need one family. Artifacts without a renderable
 * URL are dropped instead of producing an empty tile.
 */
function localCreativeResultId(kind: CreativeMediaItem['kind'], url: string): string {
  let hash = 2166136261;
  for (let index = 0; index < url.length; index += 1) {
    hash ^= url.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `local-${kind}-${(hash >>> 0).toString(16)}`;
}

function agentMediaFields(
  artifacts: readonly AgentGenerationArtifact[],
): Pick<
  CreativeMessage,
  | 'media'
  | 'imageUrl'
  | 'imageUrls'
  | 'videoUrl'
  | 'videoUrls'
  | 'audioUrl'
  | 'audioUrls'
  | 'generationId'
  | 'results'
> {
  const media = artifacts
    .filter((artifact) => artifact.url.trim().length > 0)
    .map((artifact) => ({ kind: artifact.kind, url: artifact.url.trim() }));
  const urlsOf = (kind: AgentGenerationArtifact['kind']): string[] => media
    .filter((item) => item.kind === kind)
    .map((item) => item.url);
  const imageUrls = urlsOf('image');
  const videoUrls = urlsOf('video');
  const audioUrls = urlsOf('audio');
  const generationIds = [...new Set(
    artifacts
      .map((artifact) => artifact.generationId?.trim())
      .filter((value): value is string => Boolean(value)),
  )];
  const seenResultIds = new Set<string>();
  const results = artifacts.flatMap((artifact) => {
    const url = artifact.url.trim();
    const explicitResultId = artifact.resultId?.trim();
    if (!explicitResultId && !url) return [];
    const resultId = explicitResultId || localCreativeResultId(artifact.kind, url);
    if (seenResultIds.has(resultId)) return [];
    seenResultIds.add(resultId);
    return [{
      resultId,
      kind: artifact.kind,
      ...(explicitResultId ? {} : { url }),
      ...(artifact.generationId?.trim() ? { generationId: artifact.generationId.trim() } : {}),
      ...(artifact.assetId?.trim() ? { assetId: artifact.assetId.trim() } : {}),
    }];
  });
  return {
    media,
    imageUrl: imageUrls[0],
    imageUrls,
    videoUrl: videoUrls[0],
    videoUrls,
    audioUrl: audioUrls[0],
    audioUrls,
    // One generation backs the ordinary one-tool turn; a multi-tool agent
    // turn keeps the id on each result and uses the first as the display id.
    ...(generationIds.length > 0 ? { generationId: generationIds[0] } : {}),
    results,
  };
}

/** The slice of the generations service the conversation builder consumes. */
interface AgentsGenerationsServiceLike {
  /**
   * Maps the `results` array hydrated inline on a list record into renderable
   * media without any per-record request.
   */
  mediaResultsFromRecord(
    record: Pick<GenerationRecord, 'results'>,
  ): Promise<GenerationMediaResult[]>;
  /**
   * Single-generation results read. Used only when a locally stored agent
   * turn's result media was stripped from browser storage and must be
   * rehydrated.
   */
  listMediaResults(generationId: string): Promise<GenerationMediaResult[]>;
}

/** The slice of the generations service the asset save action consumes. */
interface AgentsGenerationsSaveServiceLike {
  saveToAssets(input: {
    generationId: string;
    resultId: string;
    title?: string;
  }): Promise<{ assetId?: string }>;
}

/** Direct-URL artifact saver used when no generation record backs the result. */
export interface CreativeArtifactSaveServiceLike {
  saveArtifact(input: {
    url: string;
    kind: CreativeMediaItem['kind'];
    title?: string;
  }): Promise<{ assetId?: string }>;
}

function artifactContentType(kind: CreativeMediaItem['kind'], contentType?: string | null): string {
  const normalized = (contentType ?? '').trim().toLowerCase();
  if (normalized && normalized !== 'application/octet-stream') return normalized;
  if (kind === 'video') return 'video/mp4';
  if (kind === 'audio') return 'audio/mpeg';
  return 'image/png';
}

function artifactFileExtension(kind: CreativeMediaItem['kind'], contentType: string): string {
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

async function saveCreativeArtifactViaDrive(input: {
  url: string;
  kind: CreativeMediaItem['kind'];
  title?: string;
}): Promise<{ assetId?: string }> {
  const [driveModule, assetsModule] = await Promise.all([
    import('@sdkwork/agents-pc-core/sdk/driveUploadService'),
    import('@sdkwork/agents-pc-core/sdk/assetsAppSdkClient'),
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

// ---------------------------------------------------------------------------
// Client-side session metadata
// ---------------------------------------------------------------------------

/**
 * The backend groups records into conversations through `conversationId`;
 * session titles, pins and deletions are presentation-only state and live in
 * account-scoped storage keyed by that conversation id, so a reload keeps them
 * and another account never sees them.
 */
const SESSION_TITLE_PREFIX = 'creative_session_title:';
const SESSION_PINNED_PREFIX = 'creative_session_pinned:';
const SESSION_HIDDEN_PREFIX = 'creative_session_hidden:';
const HIDDEN_RECORD_IDS_KEY = 'creative_hidden_record_ids';
const RECORD_PROMPTS_KEY = 'creative_record_prompts';
const RECORD_SETTINGS_KEY = 'creative_record_settings';
/** Kept prompts are only a display/replay cache; cap the account-scoped map. */
const RECORD_PROMPTS_LIMIT = 200;
/**
 * Agent-mode turns are produced by the host agent runtime (tool calls), not
 * by one generations command, so no generations record backs the conversation
 * turn. Persist the terminal turn account-scoped so a reload keeps it in the
 * creative history; media URLs are rehydrated from the result ids when the
 * stored URL is too large for browser storage (for example a data URI).
 */
const AGENT_TURNS_KEY = 'creative_agent_turns';
const AGENT_TURNS_PER_CONVERSATION_LIMIT = 100;
const AGENT_TURN_CONVERSATIONS_LIMIT = 50;
const AGENT_TURN_URL_MAX_CHARS = 2048;

interface StoredAgentTurn {
  prompt: string;
  createdAt: string;
  message: CreativeMessage;
}

function readStoredAgentTurns(): Record<string, StoredAgentTurn[]> {
  try {
    const raw = readAccountScopedItem(AGENT_TURNS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, StoredAgentTurn[]> = {};
    for (const [conversationId, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!Array.isArray(value)) continue;
      const turns: StoredAgentTurn[] = [];
      for (const entry of value) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
        const candidate = entry as Partial<StoredAgentTurn>;
        if (typeof candidate.prompt !== 'string') continue;
        if (!candidate.message || typeof candidate.message !== 'object') continue;
        turns.push({
          prompt: candidate.prompt,
          createdAt: typeof candidate.createdAt === 'string'
            ? candidate.createdAt
            : (typeof candidate.message.createdAt === 'string' ? candidate.message.createdAt : ''),
          message: candidate.message as CreativeMessage,
        });
      }
      if (turns.length > 0) result[conversationId] = turns;
    }
    return result;
  } catch {
    return {};
  }
}

function writeStoredAgentTurns(turns: Record<string, StoredAgentTurn[]>): void {
  try {
    writeAccountScopedItem(AGENT_TURNS_KEY, JSON.stringify(turns));
  } catch {
    // Storage can be unavailable or full; the live session still works.
  }
}

/**
 * Generation record ids already represented by a locally stored Agent Mode
 * turn.
 *
 * Agent tool calls create ordinary generations records without the creative
 * conversation key (the agent runtime has no composer conversation id), so the
 * sidebar history read would surface each result as an extra standalone
 * `legacy:` conversation beside the Agent turn that produced it. Filtering
 * these ids keeps the Agent turn as the single transcript entry while the
 * records stay available for asset save / result rehydration.
 */
export function storedAgentGenerationIds(): Set<string> {
  const ids = new Set<string>();
  for (const turns of Object.values(readStoredAgentTurns())) {
    for (const turn of turns) {
      const generationId = turn.message.generationId?.trim();
      if (generationId) ids.add(generationId);
      for (const result of turn.message.results ?? []) {
        const resultGenerationId = result.generationId?.trim();
        if (resultGenerationId) ids.add(resultGenerationId);
      }
    }
  }
  return ids;
}

function storableMediaUrl(url: string | undefined): string | undefined {
  const trimmed = url?.trim();
  if (!trimmed || trimmed.startsWith('data:')) return undefined;
  return trimmed.length <= AGENT_TURN_URL_MAX_CHARS ? trimmed : undefined;
}

function sanitizeAgentMessageForStorage(message: CreativeMessage): CreativeMessage {
  const media = (message.media ?? [])
    .map((item) => ({ kind: item.kind, url: storableMediaUrl(item.url) ?? '' }))
    .filter((item) => item.url.length > 0);
  const urlsOf = (kind: CreativeMediaItem['kind']): string[] => media
    .filter((item) => item.kind === kind)
    .map((item) => item.url);
  const imageUrls = urlsOf('image');
  const videoUrls = urlsOf('video');
  const audioUrls = urlsOf('audio');
  const sanitized: CreativeMessage = {
    ...message,
    media: media.length > 0 ? media : undefined,
    imageUrl: imageUrls[0],
    imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
    videoUrl: videoUrls[0],
    videoUrls: videoUrls.length > 0 ? videoUrls : undefined,
    audioUrl: audioUrls[0],
    audioUrls: audioUrls.length > 0 ? audioUrls : undefined,
    // Result metadata stays: `generationId`/`resultId` rehydrate media whose
    // provider URL was stripped here.
    results: message.results?.filter((result) => result.resultId?.trim()),
  };
  return sanitized;
}

function listServerCreativeSessions(): Promise<CreativeAgentHistorySession[]> {
  const port = getCreativeAgentHistoryPort();
  if (!port) return Promise.resolve([]);
  return port.listSessions().catch((error) => {
    console.warn('Failed to list server Agent Mode sessions.', error);
    return [] as CreativeAgentHistorySession[];
  });
}

function serverTurnToPair(
  conversationId: string,
  turn: CreativeAgentHistoryTurn,
  index: number,
): { createdAt: string; messages: [CreativeMessage, CreativeMessage] } {
  const media: CreativeMediaItem[] = [];
  const results: Array<{
    resultId: string;
    kind: CreativeMediaItem['kind'];
    generationId?: string;
    assetId?: string;
    url?: string;
  }> = [];
  for (const artifact of turn.artifacts) {
    const url = artifact.url.trim();
    if (!url) continue;
    if (!media.some((item) => item.kind === artifact.kind && item.url === url)) {
      media.push({ kind: artifact.kind, url });
    }
    const explicitResultId = artifact.resultId?.trim();
    const resultId = explicitResultId || localCreativeResultId(artifact.kind, url);
    if (results.some((result) => result.resultId === resultId)) continue;
    results.push({
      resultId,
      kind: artifact.kind,
      ...(explicitResultId ? {} : { url }),
      ...(artifact.generationId?.trim() ? { generationId: artifact.generationId.trim() } : {}),
      ...(artifact.assetId?.trim() ? { assetId: artifact.assetId.trim() } : {}),
    });
  }
  const createdAt = turn.createdAt || '';
  const userMessage: CreativeMessage = {
    id: `${conversationId}:server:${index}:user`,
    role: 'user',
    text: turn.prompt,
    createdAt,
  };
  let assistantMessage: CreativeMessage = {
    id: `${conversationId}:server:${index}:assistant`,
    role: 'assistant',
    text: turn.text ?? '',
    createdAt,
    stage: 'completed',
    mode: 'agent',
    ...(turn.modelInfo ? { modelInfo: turn.modelInfo } : {}),
    ...(results.length > 0 ? { results } : {}),
  };
  if (media.length > 0) {
    assistantMessage = applyMediaToMessage(assistantMessage, media);
  }
  return { createdAt, messages: [userMessage, assistantMessage] };
}

function mergeServerAgentTurns(
  base: CreativeSession | null,
  conversationId: string,
  turns: readonly CreativeAgentHistoryTurn[],
  options: { agentSessionId?: string; title?: string },
): CreativeSession | null {
  if (CreativeSessionStore.isHidden(conversationId)) return base;
  const existingMessages = base?.messages ?? [];
  const matchedExistingUsers = new Set<number>();
  const serverPairs: Array<{ createdAt: string; order: number; messages: CreativeMessage[] }> = [];
  turns.forEach((turn, index) => {
    const prompt = turn.prompt.trim();
    const serverTime = Date.parse(turn.createdAt);
    let duplicate = false;
    for (let messageIndex = 0; messageIndex < existingMessages.length; messageIndex += 1) {
      if (matchedExistingUsers.has(messageIndex)) continue;
      const candidate = existingMessages[messageIndex];
      if (candidate.role !== 'user') continue;
      if ((candidate.text ?? '').trim() !== prompt) continue;
      const candidateTime = Date.parse(candidate.createdAt ?? '');
      if (
        Number.isFinite(serverTime)
        && Number.isFinite(candidateTime)
        && Math.abs(serverTime - candidateTime) > 15 * 60 * 1000
      ) {
        continue;
      }
      matchedExistingUsers.add(messageIndex);
      duplicate = true;
      break;
    }
    if (duplicate) return;
    const pair = serverTurnToPair(conversationId, turn, index);
    serverPairs.push({ createdAt: pair.createdAt, order: index, messages: [...pair.messages] });
  });
  if (serverPairs.length === 0 && !base) return null;
  const combined: Array<{ createdAt: string; order: number; messages: CreativeMessage[] }> = [];
  for (let index = 0; index < existingMessages.length; index += 2) {
    const user = existingMessages[index];
    const assistant = existingMessages[index + 1];
    const messages: CreativeMessage[] = user ? [user] : [];
    if (assistant) messages.push(assistant);
    if (messages.length > 0) {
      combined.push({
        createdAt: user?.createdAt || assistant?.createdAt || '',
        order: index,
        messages,
      });
    }
  }
  let order = existingMessages.length + 1;
  for (const pair of serverPairs) {
    combined.push({ ...pair, order: order++ });
  }
  combined.sort((left, right) => (
    left.createdAt.localeCompare(right.createdAt) || left.order - right.order
  ));
  const messages = combined.flatMap((pair) => pair.messages);
  const firstPrompt = combined[0]?.messages[0]?.text?.trim() || '';
  const storedTitle = CreativeSessionStore.title(conversationId);
  const agentSessionId = options.agentSessionId?.trim() || base?.agentSessionId;
  return {
    id: conversationId,
    title: storedTitle
      || base?.title
      || options.title?.trim()
      || (firstPrompt.length > 18 ? `${firstPrompt.slice(0, 18)}...` : firstPrompt)
      || translateCreativeText('agents.creative.service.conversationTitle'),
    isPinned: base?.isPinned ?? CreativeSessionStore.isPinned(conversationId),
    messages,
    ...(agentSessionId ? { agentSessionId } : {}),
    agentHistoryPending: false,
  };
}

function applyMediaToMessage(
  message: CreativeMessage,
  media: readonly CreativeMediaItem[],
): CreativeMessage {
  const urlsOf = (kind: CreativeMediaItem['kind']): string[] => media
    .filter((item) => item.kind === kind)
    .map((item) => item.url);
  const imageUrls = urlsOf('image');
  const videoUrls = urlsOf('video');
  const audioUrls = urlsOf('audio');
  return {
    ...message,
    media: [...media],
    imageUrl: imageUrls[0],
    imageUrls,
    videoUrl: videoUrls[0],
    videoUrls,
    audioUrl: audioUrls[0],
    audioUrls,
    mediaPending: false,
  };
}
/** Sidebar history read ceiling: 5 keyset pages of 100 records. */
const GET_SESSIONS_MAX_PAGES = 5;

function readLocalFlag(key: string): boolean {
  return readAccountScopedItem(key) === '1';
}

function writeLocalFlag(key: string, value: boolean): void {
  if (value) writeAccountScopedItem(key, '1');
  else removeAccountScopedItem(key);
}

export const CreativeSessionStore = {
  title(conversationId: string): string | null {
    return readAccountScopedItem(SESSION_TITLE_PREFIX + conversationId);
  },
  rename(conversationId: string, title: string): void {
    writeAccountScopedItem(SESSION_TITLE_PREFIX + conversationId, title);
  },
  isPinned(conversationId: string): boolean {
    return readLocalFlag(SESSION_PINNED_PREFIX + conversationId);
  },
  setPinned(conversationId: string, pinned: boolean): void {
    writeLocalFlag(SESSION_PINNED_PREFIX + conversationId, pinned);
  },
  isHidden(conversationId: string): boolean {
    return readLocalFlag(SESSION_HIDDEN_PREFIX + conversationId);
  },
  setHidden(conversationId: string, hidden: boolean): void {
    writeLocalFlag(SESSION_HIDDEN_PREFIX + conversationId, hidden);
  },
  /**
   * Record ids the user deleted from a conversation. Deletion is presentational
   * (the generations contract has no record delete), so the hidden set keeps a
   * reload from resurrecting the turn.
   */
  hiddenRecordIds(): Set<string> {
    try {
      const raw = readAccountScopedItem(HIDDEN_RECORD_IDS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
    } catch {
      return new Set();
    }
  },
  hideRecord(recordId: string): void {
    const ids = CreativeSessionStore.hiddenRecordIds();
    ids.add(recordId);
    writeAccountScopedItem(HIDDEN_RECORD_IDS_KEY, JSON.stringify([...ids]));
  },
  /**
   * Full prompt of one generation record.
   *
   * The generations record only exposes `promptPreview`, which the server caps
   * (200 chars), so a reloaded conversation showed a cut-off prompt and the
   * "重新生成" action replayed that cut-off text. The browser keeps the prompt
   * it actually submitted, keyed by record id, so the transcript and the redo
   * action use the user's words. This is the same account-scoped local storage
   * the prompt history already uses.
   */
  promptFor(recordId: string): string | null {
    const entry = CreativeSessionStore.readPromptCache()[recordId];
    return typeof entry?.prompt === 'string' && entry.prompt.trim() ? entry.prompt : null;
  },
  rememberPrompt(recordId: string, prompt: string): void {
    const trimmed = prompt.trim();
    if (!recordId.trim() || !trimmed) return;
    const cache = CreativeSessionStore.readPromptCache();
    cache[recordId] = { prompt: trimmed, savedAt: Date.now() };
    const entries = Object.entries(cache)
      .sort(([, left], [, right]) => left.savedAt - right.savedAt)
      .slice(-RECORD_PROMPTS_LIMIT);
    writeAccountScopedItem(RECORD_PROMPTS_KEY, JSON.stringify(Object.fromEntries(entries)));
  },
  /**
   * Composer snapshot that produced one generation record.
   *
   * The generations record does not carry frontend settings (model,
   * parameters, references, lyrics), so "regenerate" lost them after reload.
   * Keeping the snapshot account-scoped lets the card replay the exact turn.
   */
  rememberSettings(recordId: string, settings: Record<string, unknown> | undefined): void {
    const id = recordId.trim();
    if (!id || !settings || Object.keys(settings).length === 0) return;
    let cache: Record<string, { settings: Record<string, unknown>; savedAt: number }> = {};
    try {
      const raw = readAccountScopedItem(RECORD_SETTINGS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
          if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
          const candidate = value as { settings?: unknown; savedAt?: unknown };
          if (!candidate.settings || typeof candidate.settings !== 'object' || Array.isArray(candidate.settings)) continue;
          cache[key] = {
            settings: candidate.settings as Record<string, unknown>,
            savedAt: typeof candidate.savedAt === 'number' ? candidate.savedAt : 0,
          };
        }
      }
    } catch {
      cache = {};
    }
    cache[id] = { settings, savedAt: Date.now() };
    const entries = Object.entries(cache)
      .sort(([, left], [, right]) => left.savedAt - right.savedAt)
      .slice(-RECORD_PROMPTS_LIMIT);
    try {
      writeAccountScopedItem(RECORD_SETTINGS_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // Storage can be unavailable or full; regenerate still uses defaults.
    }
  },
  settingsFor(recordId: string): Record<string, unknown> | undefined {
    try {
      const raw = readAccountScopedItem(RECORD_SETTINGS_KEY);
      if (!raw) return undefined;
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined;
      const entry = (parsed as Record<string, unknown>)[recordId];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return undefined;
      const settings = (entry as { settings?: unknown }).settings;
      return settings && typeof settings === 'object' && !Array.isArray(settings)
        ? settings as Record<string, unknown>
        : undefined;
    } catch {
      return undefined;
    }
  },
  readPromptCache(): Record<string, { prompt: string; savedAt: number }> {
    try {
      const raw = readAccountScopedItem(RECORD_PROMPTS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const cache: Record<string, { prompt: string; savedAt: number }> = {};
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (!value || typeof value !== 'object') continue;
        const entry = value as { prompt?: unknown; savedAt?: unknown };
        if (typeof entry.prompt !== 'string') continue;
        cache[key] = {
          prompt: entry.prompt,
          savedAt: typeof entry.savedAt === 'number' ? entry.savedAt : 0,
        };
      }
      return cache;
    } catch {
      return {};
    }
  },
};

export class CreativeService {
  /**
   * Builds one conversation session from its records: turns replay oldest
   * first, result URLs resolve in parallel, and the title/pin presentation
   * state comes from the local store.
   */
  static async buildConversationSession(
    generationsService: AgentsGenerationsServiceLike,
    conversationId: string,
    records: readonly GenerationRecord[],
    options: { resolveMedia?: boolean } = {},
  ): Promise<CreativeSession | null> {
    if (CreativeSessionStore.isHidden(conversationId)) return null;
    // Locally deleted turns stay deleted across reloads.
    const hiddenRecords = CreativeSessionStore.hiddenRecordIds();
    // `listRecords` returns newest first; turns replay oldest first.
    const turns = [...records]
      .filter((record) => !hiddenRecords.has(record.id))
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
    // Agent-mode turns have no generations record of their own; merge the
    // account-scoped local turns with the server records in chronological order.
    const storedAgentTurns = (readStoredAgentTurns()[conversationId] ?? []).filter((turn) => (
      !hiddenRecords.has(turn.message.id)
      && !(turn.message.generationId && hiddenRecords.has(turn.message.generationId))
    ));
    // List responses hydrate every record's `results` inline from one batched
    // backend lookup, so mapping the page costs zero extra requests per record
    // (`LIST_QUERY_SPEC`). The sidebar list still defers this pure mapping to
    // the per-session load to keep its initial projection small.
    const mediaByRecord = new Map<string, GenerationMediaResult[]>();
    const resultUrls = new Map<string, string>();
    if (options.resolveMedia !== false) {
      await Promise.all(turns
        .filter((record) => record.status === 'succeeded')
        .map(async (record) => {
          const media = await generationsService
            .mediaResultsFromRecord(record)
            .catch(() => [] as GenerationMediaResult[]);
          mediaByRecord.set(record.id, media);
        }));
      // Stored agent turns already carry their non-ephemeral media URLs in
      // browser storage. Only a turn whose media was stripped (inline data
      // URLs or oversized URLs) needs the single-generation results fallback.
      const storedGenerationIds = new Set<string>();
      for (const turn of storedAgentTurns) {
        const resultCount = (turn.message.results ?? []).filter((result) => result.resultId?.trim()).length;
        const mediaCount = turn.message.media?.length ?? 0;
        if (mediaCount >= resultCount) {
          continue;
        }
        for (const result of turn.message.results ?? []) {
          if (result.generationId?.trim() && result.resultId?.trim()) {
            storedGenerationIds.add(result.generationId.trim());
          }
        }
      }
      await Promise.all([...storedGenerationIds].map(async (generationId) => {
        const media = await generationsService
          .listMediaResults(generationId)
          .catch(() => [] as GenerationMediaResult[]);
        for (const item of media) {
          const resultId = item.generationResult.id?.trim();
          if (resultId && item.url) {
            resultUrls.set(resultId, item.url);
          }
        }
      }));
    }
    const pairs: Array<{ createdAt: string; order: number; messages: CreativeMessage[] }> = [];
    let order = 0;
    for (const record of turns) {
      const media = mediaByRecord.get(record.id) ?? [];
      const storedPrompt = CreativeSessionStore.promptFor(record.id);
      const promptPreview = record.promptPreview?.trim();
      const prompt = storedPrompt || promptPreview || record.operationType;
      const userMessage: CreativeMessage = {
        id: `${record.id}-prompt`,
        role: 'user',
        text: prompt,
        createdAt: record.createdAt,
        promptMissing: !storedPrompt && !promptPreview,
      };
      const assistantMessage = toAssistantMessage(
        record,
        media,
        record.id,
        prompt,
        CreativeSessionStore.settingsFor(record.id),
      );
      pairs.push({
        createdAt: record.createdAt,
        order: order++,
        messages: [
          userMessage,
          options.resolveMedia === false && assistantMessage.stage === 'completed'
            ? { ...assistantMessage, mediaPending: true }
            : assistantMessage,
        ],
      });
    }
    for (const turn of storedAgentTurns) {
      let message = turn.message;
      const media: CreativeMediaItem[] = [...(message.media ?? [])];
      for (const result of message.results ?? []) {
        const url = resultUrls.get(result.resultId);
        if (url && !media.some((item) => item.kind === result.kind && item.url === url)) {
          media.push({ kind: result.kind, url });
        }
      }
      if (media.length > 0) {
        message = applyMediaToMessage(message, media);
      } else if (options.resolveMedia === false && (message.results?.length ?? 0) > 0) {
        message = { ...message, mediaPending: true };
      }
      const createdAt = turn.createdAt || message.createdAt || '';
      pairs.push({
        createdAt,
        order: order++,
        messages: [
          {
            id: `${message.id}-prompt`,
            role: 'user',
            text: turn.prompt,
            createdAt,
          },
          message,
        ],
      });
    }
    if (pairs.length === 0) return null;
    pairs.sort((left, right) => (
      left.createdAt.localeCompare(right.createdAt) || left.order - right.order
    ));
    const messages = pairs.flatMap((pair) => pair.messages);
    const firstPrompt = pairs[0]?.messages[0]?.text?.trim() || '';
    const storedTitle = CreativeSessionStore.title(conversationId);
    return {
      id: conversationId,
      title: storedTitle
        || (firstPrompt.length > 18 ? `${firstPrompt.slice(0, 18)}...` : firstPrompt)
        || translateCreativeText('agents.creative.service.conversationTitle'),
      isPinned: CreativeSessionStore.isPinned(conversationId),
      messages,
    };
  }

  /**
   * Authoritative turn list for one conversation. The sidebar reassembles from
   * the newest global page, which truncates conversations that fall outside
   * the page window; opening a session re-fetches its own turns so a long
   * conversation always shows completely.
   */
  static async loadSession(
    conversationId: string,
    options: { agentSessionId?: string; title?: string } = {},
  ): Promise<CreativeSession | null> {
    try {
      const generationsService = await loadGenerationsService();
      // Read every page of this conversation (bounded like the sidebar read)
      // so a conversation longer than one 100-record page is not truncated to
      // its newest turns when the user opens it.
      const records: GenerationRecord[] = [];
      let cursor: string | undefined;
      try {
        for (let pageIndex = 0; pageIndex < GET_SESSIONS_MAX_PAGES; pageIndex += 1) {
          const page = await generationsService.listRecords({
            pageSize: 100,
            conversationId,
            ...(cursor ? { cursor } : {}),
          });
          records.push(...page.items);
          cursor = page.nextCursor;
          if (!cursor) break;
        }
      } catch (error) {
        // Agent-only conversations still load from their managed Agents
        // session when the generations surface is unavailable.
        console.error('Failed to load generation records for the conversation.', error);
      }
      const base = await CreativeService.buildConversationSession(
        generationsService,
        conversationId,
        records,
      );
      const agentSessionId = options.agentSessionId?.trim() || base?.agentSessionId?.trim();
      const historyPort = getCreativeAgentHistoryPort();
      if (!agentSessionId || !historyPort) {
        return base && agentSessionId ? { ...base, agentSessionId } : base;
      }
      let serverTurns: CreativeAgentHistoryTurn[] = [];
      try {
        serverTurns = await historyPort.loadTurns(agentSessionId);
      } catch (error) {
        console.warn('Failed to load the managed Agent Mode session turns.', error);
      }
      if (serverTurns.length === 0) {
        return base ? { ...base, agentSessionId, agentHistoryPending: false } : null;
      }
      return mergeServerAgentTurns(base, conversationId, serverTurns, {
        agentSessionId,
        title: options.title,
      });
    } catch (error) {
      console.error('Failed to load the conversation turns.', error);
      return null;
    }
  }

  /**
   * Reassembles the creative sessions from the generation records.
   *
   * Records sharing a `conversationId` are turns of ONE multi-turn session:
   * the previous implementation mapped every record to its own session, which
   * fragmented a conversation into one session per generation after a reload.
   * Records without a grouping key (legacy or direct-API) stay standalone.
   */
  static async getSessions(): Promise<CreativeSession[]> {
    try {
      const generationsService = await loadGenerationsService();
      const serverSessionsPromise = listServerCreativeSessions();
      // The keyset cursor works, so the sidebar can read the whole history:
      // a single page used to hide conversations older than the page window
      // from the list entirely.
      const records: GenerationRecord[] = [];
      let cursor: string | undefined;
      try {
        for (let page = 0; page < GET_SESSIONS_MAX_PAGES; page += 1) {
          const result = await generationsService.listRecords({
            pageSize: 100,
            ...(cursor ? { cursor } : {}),
          });
          records.push(...result.items);
          cursor = result.nextCursor;
          if (!cursor) break;
        }
      } catch (error) {
        // An Agent-only deployment can still list its server-side Agent
        // conversations when the generations surface is unavailable.
        console.error('Failed to load generation history for the sidebar.', error);
      }
      const serverSessions = await serverSessionsPromise;
      // Agent tool generations have no creative conversation id; suppress
      // their standalone record sessions because the stored Agent turn is
      // already the transcript entry for those results.
      const agentGenerationIds = storedAgentGenerationIds();
      const groups = new Map<string, GenerationRecord[]>();
      for (const record of records) {
        if (agentGenerationIds.has(record.id)) continue;
        const conversationId = record.conversationId?.trim() || `legacy:${record.id}`;
        const bucket = groups.get(conversationId);
        if (bucket) bucket.push(record);
        else groups.set(conversationId, [record]);
      }
      // Agent-only conversations have no generation records; restore them from
      // the local agent-turn store so a reload keeps them in the sidebar.
      for (const conversationId of Object.keys(readStoredAgentTurns())) {
        if (!groups.has(conversationId)) {
          groups.set(conversationId, []);
        }
      }
      const serverByConversation = new Map<string, CreativeAgentHistorySession>();
      for (const serverSession of serverSessions) {
        const conversationId = serverSession.conversationId?.trim();
        if (!conversationId || !serverSession.sessionId) continue;
        const existing = serverByConversation.get(conversationId);
        if (!existing || (serverSession.updatedAt ?? '').localeCompare(existing.updatedAt ?? '') > 0) {
          serverByConversation.set(conversationId, { ...serverSession, conversationId });
        }
      }
      // Groups inherit the page's newest-first order; the first group is the
      // conversation the view opens, and the only one that pays the media
      // fetches at startup.
      const sessions: CreativeSession[] = [];
      const builtConversationIds = new Set<string>();
      let newestConversation = true;
      for (const [conversationId, groupRecords] of groups) {
        const session = await CreativeService.buildConversationSession(
          generationsService,
          conversationId,
          groupRecords,
          { resolveMedia: newestConversation },
        );
        newestConversation = false;
        if (!session) continue;
        builtConversationIds.add(conversationId);
        const serverSession = serverByConversation.get(conversationId);
        sessions.push(serverSession
          ? { ...session, agentSessionId: serverSession.sessionId }
          : session);
      }
      // Cross-device Agent Mode conversations live on the managed Agents
      // backend; list them as pending sidebar entries and load their turns
      // only when the user selects them (one request per selection, never a
      // per-row fan-out over the sidebar).
      for (const [conversationId, serverSession] of serverByConversation) {
        if (builtConversationIds.has(conversationId)) continue;
        if (CreativeSessionStore.isHidden(conversationId)) continue;
        const storedTitle = CreativeSessionStore.title(conversationId);
        sessions.push({
          id: conversationId,
          title: storedTitle
            || serverSession.title?.trim()
            || translateCreativeText('agents.creative.service.conversationTitle'),
          isPinned: CreativeSessionStore.isPinned(conversationId),
          messages: [],
          agentSessionId: serverSession.sessionId,
          agentHistoryPending: true,
        });
      }
      sessions.sort((left, right) => {
        if (left.isPinned !== right.isPinned) return left.isPinned ? -1 : 1;
        return 0;
      });
      return sessions;
    } catch (error) {
      // The generations app service may be unavailable in hosted portal
      // environments (no route registered); the creative page degrades to an
      // empty session list instead of failing to load.
      console.error('Failed to load generation sessions.', error);
      return [];
    }
  }

  static async generateContent(
    prompt: string,
    mode: string,
    onUpdate: (message: CreativeMessage) => void,
    model?: string,
    options: CreativeGenerationOptions = {},
  ): Promise<CreativeMessage> {
    // Agent mode is owned by the host agent runtime when one is configured:
    // the runtime plans the work and calls the media tools, so it can produce
    // any of the creation types. A host without an agent runtime keeps the
    // previous assisted-image path below.
    if (mode === 'agent') {
      const agentRunner = getAgentGenerationPort();
      if (agentRunner) {
        return CreativeService.generateWithAgent(prompt, onUpdate, options, agentRunner);
      }
    }
    const generationsService = await loadGenerationsService();
    // The mode is preserved. It used to be collapsed by
    // `mode === 'video' ? 'video' : 'image'`, which silently replayed music,
    // voice, sound-effect, digital-human and action prompts as text-to-image.
    //
    // `agent` is deliberately left on its previous assisted-image behaviour: it
    // is not a generation modality, and re-pointing it is a separate product
    // decision from the modality-collapse fix.
    //
    // The same helper backs the credit estimate, so the priced command and the
    // submitted command always route identically.
    const dispatch = resolveCreativeDispatch(mode, {
      hasReferenceImages: options.hasReferenceImages,
      generationMode: options.generationMode,
    });
    if (!dispatch) {
      throw new Error(translateCreativeText('agents.creative.service.notGenerationMode', { mode }));
    }
    const modality = dispatch.modality;
    // Resolve the selected model through the unified creative model catalog:
    // stale or deprecated ids fall back to the replacement/default model.
    const resolvedModel = model
      ? creativeModelCatalogService.resolveSelection(modality, model)
      : undefined;
    const resolvedModelLabel = resolvedModel
      ? creativeModelCatalogService.getDefinition(modality, resolvedModel)?.label ?? resolvedModel
      : undefined;
    // The command body carries the bare model id; the catalog vendor code must
    // ride along as `parameters.vendor`, or the backend vendor resolution
    // falls back to the modality default and non-OpenAI models are dispatched
    // to the wrong upstream.
    const resolvedVendorCode = resolvedModel
      ? creativeModelCatalogService.getDefinition(modality, resolvedModel)?.vendorCode
      : undefined;
    const commandParameters = compactCreativeCommandParameters({
      ...(resolvedVendorCode ? { vendor: resolvedVendorCode } : {}),
      // Agent mode carries its orchestration model and the media models it may
      // call. The dispatch currently stays on the assisted-image path, so these
      // ride the free-form parameters object for the agent runtime to consume.
      ...(mode === 'agent' && options.agentLlmModel
        ? { agentModel: options.agentLlmModel }
        : {}),
      ...(mode === 'agent' && options.agentImageModels?.length
        ? { agentImageModels: options.agentImageModels }
        : {}),
      ...(mode === 'agent' && options.agentVideoModels?.length
        ? { agentVideoModels: options.agentVideoModels }
        : {}),
      ...options.commandParameters,
    });
    // User-supplied lyrics select the lyrics_to_music surface: the vendor
    // adapters only read the lyrics field on that operation (Suno composes the
    // lyrics into its prompt; MiniMax forwards them as the lyrics input).
    const hasLyrics = typeof commandParameters?.lyrics === 'string'
      && commandParameters.lyrics.trim().length > 0;
    const operationType = modality === 'music' && hasLyrics
      ? 'lyrics_to_music'
      : dispatch.operationType;
    const pendingMessage: CreativeMessage = {
      id: uuid(),
      role: 'assistant',
      text: prompt,
      stage: 'thinking',
      progress: 0,
      stageLabel: translateCreativeText('agents.creative.service.queued'),
      previewUrl: options.previewImageUrl,
      mode: resolveCreativeCreationType(mode).id,
      operationType,
      modelInfo: resolvedModelLabel ?? `SDKWork ${creativeModeLabel(mode, operationType)}`,
      imageUrls: [],
      videoUrls: [],
      audioUrls: [],
    };
    onUpdate(pendingMessage);

    // The avatar operation accepts exactly one driver: a prompt or an audio
    // clip, never both. When the composer attached driving audio, send the
    // empty prompt so the server dispatches the audio-driven avatar rather
    // than rejecting the command; the original text is still kept for the
    // conversation record below.
    const audioDrivenAvatar = operationType === 'avatar'
      && typeof commandParameters?.audioUrl === 'string'
      && commandParameters.audioUrl.trim().length > 0;
    const requestPrompt = options.commandPrompt !== undefined
      ? options.commandPrompt.trim()
      : prompt.trim();
    const command = await generationsService.create({
      modality,
      operationType,
      prompt: audioDrivenAvatar ? '' : requestPrompt,
      ...(options.conversationId?.trim()
        ? { conversationId: options.conversationId.trim() }
        : {}),
      ...(resolvedModel ? { model: resolvedModel } : {}),
      ...(commandParameters ? { parameters: commandParameters } : {}),
      ...(options.commandInputAssetIds?.length
        ? { inputAssetIds: options.commandInputAssetIds }
        : {}),
    });
    // Persist the submitted prompt and composer snapshot as soon as the record
    // exists: the record only stores a capped preview and has no frontend
    // settings, and a turn that fails or is cancelled before completion must
    // still reload with its full prompt and exact replay settings.
    CreativeSessionStore.rememberPrompt(command.id, prompt);
    CreativeSessionStore.rememberSettings(command.id, options.replaySettings);
    const record = await generationsService.waitForCompletion(command, {
      onStatus(current) {
        onUpdate({
          ...pendingMessage,
          stage: current.status === 'queued' ? 'thinking' : 'loading',
          progress: toProgress(current),
          stageLabel: toStageLabel(current, pendingMessage.mode ?? ''),
          modelInfo: toModelInfo(current),
        });
      },
    });
    const media = await generationsService.listMediaResults(record.id);
    if (media.length === 0) {
      throw new Error('Generation completed without a renderable media result.');
    }
    const finalMessage = toAssistantMessage(
      record,
      media,
      pendingMessage.id,
      prompt,
      options.replaySettings,
    );
    onUpdate(finalMessage);
    return finalMessage;
  }

  /**
   * Agent-mode submit.
   *
   * The host runtime owns planning and tool calls; this method only
   * translates its progress into the creative turn model. The pending turn is
   * emitted immediately, every streamed update patches it, and the returned
   * turn is the terminal message. A failing runtime rejects (the caller shows
   * the failure), mirroring `generateContent`.
   *
   * @param prompt - the user's prompt text.
   * @param onUpdate - receives the pending and every patched turn.
   * @param options - submit options; `replaySettings` carries the composer
   *   snapshot the host runner needs (agent model, media models, knobs).
   * @param runner - the configured host agent runner.
   * @returns the terminal assistant turn.
   */
  static async generateWithAgent(
    prompt: string,
    onUpdate: (message: CreativeMessage) => void,
    options: CreativeGenerationOptions,
    runner: AgentGenerationRunner,
  ): Promise<CreativeMessage> {
    const agentModel = options.agentLlmModel?.trim();
    // Composer fields also exist as direct options for callers that do not
    // carry a full replay snapshot; merge both so neither source is dropped.
    const agentSettings: Record<string, unknown> = {
      ...(options.replaySettings ?? {}),
      ...(agentModel ? { agentLlmModel: agentModel } : {}),
      ...(options.agentImageModels?.length ? { agentImageModels: [...options.agentImageModels] } : {}),
      ...(options.agentVideoModels?.length ? { agentVideoModels: [...options.agentVideoModels] } : {}),
    };
    const hasAgentSettings = Object.keys(agentSettings).length > 0;
    const pendingMessage: CreativeMessage = {
      id: uuid(),
      role: 'assistant',
      text: prompt,
      createdAt: new Date().toISOString(),
      stage: 'thinking',
      progress: 0,
      stageLabel: translateCreativeText('agents.creative.service.queued'),
      previewUrl: options.previewImageUrl,
      mode: 'agent',
      ...(agentModel ? { modelInfo: agentModel } : {}),
      imageUrls: [],
      videoUrls: [],
      audioUrls: [],
      ...(hasAgentSettings ? { settings: agentSettings } : {}),
    };
    onUpdate(pendingMessage);
    let message = pendingMessage;
    const applyUpdate = (update: AgentGenerationUpdate): void => {
      message = {
        ...message,
        ...(update.stage ? { stage: update.stage } : {}),
        ...(update.stageLabel ? { stageLabel: update.stageLabel } : {}),
        ...(update.stage === 'loading' && !update.stageLabel
          ? { stageLabel: translateCreativeText('agents.creative.service.generating') }
          : {}),
        ...(update.progress !== undefined ? { progress: update.progress } : {}),
        ...(update.text !== undefined ? { text: update.text } : {}),
        ...(update.modelInfo ? { modelInfo: update.modelInfo } : {}),
        ...(update.errorText ? { errorText: update.errorText } : {}),
        ...(update.artifacts ? agentMediaFields(update.artifacts) : {}),
      };
      onUpdate(message);
    };
    const result = await runner(
      {
        prompt,
        ...(options.conversationId?.trim()
          ? { conversationId: options.conversationId.trim() }
          : {}),
        settings: agentSettings,
      },
      applyUpdate,
    );
    const finalStage: CreativeMessage['stage'] = result.stage
      ?? (result.errorText ? 'failed' : 'completed');
    const finalMessage: CreativeMessage = {
      ...message,
      ...agentMediaFields(result.artifacts ?? []),
      ...(result.text !== undefined ? { text: result.text } : {}),
      ...(result.stageLabel ? { stageLabel: result.stageLabel } : {}),
      ...(result.modelInfo ? { modelInfo: result.modelInfo } : {}),
      ...(result.errorText ? { errorText: result.errorText } : {}),
      stage: finalStage,
      ...(finalStage === 'completed' ? { progress: 100 } : {}),
      mode: 'agent',
      ...(hasAgentSettings ? { settings: agentSettings } : {}),
    };
    const conversationId = options.conversationId?.trim();
    if (conversationId) {
      CreativeService.rememberAgentTurn(conversationId, prompt, finalMessage);
    }
    onUpdate(finalMessage);
    return finalMessage;
  }

  /**
   * Persists one terminal agent turn in the account-scoped local history.
   *
   * Agent-mode turns are not one generations command, so they have no server
   * record of their own; this keeps the turn visible after a reload and lets
   * the result ids rehydrate media that browser storage could not hold.
   */
  static rememberAgentTurn(
    conversationId: string,
    prompt: string,
    message: CreativeMessage,
  ): void {
    const key = conversationId.trim();
    if (!key) return;
    const stored = readStoredAgentTurns();
    const entry: StoredAgentTurn = {
      prompt,
      createdAt: message.createdAt || new Date().toISOString(),
      message: sanitizeAgentMessageForStorage(message),
    };
    const turns = [
      ...(stored[key] ?? []).filter((turn) => turn.message.id !== message.id),
      entry,
    ].slice(-AGENT_TURNS_PER_CONVERSATION_LIMIT);
    delete stored[key];
    stored[key] = turns;
    const keys = Object.keys(stored);
    while (keys.length > AGENT_TURN_CONVERSATIONS_LIMIT) {
      const oldest = keys.shift();
      if (oldest) delete stored[oldest];
    }
    writeStoredAgentTurns(stored);
  }

  /** Removes a locally persisted agent turn (presentational delete). */
  static forgetAgentTurn(conversationId: string, messageId: string): void {
    const stored = readStoredAgentTurns();
    const turns = (stored[conversationId] ?? []).filter(
      (turn) => turn.message.id !== messageId,
    );
    if (turns.length === 0) {
      if (!(conversationId in stored)) return;
      delete stored[conversationId];
    } else {
      stored[conversationId] = turns;
    }
    writeStoredAgentTurns(stored);
  }

  /** Keeps the locally persisted agent turn in sync with asset saves. */
  static updateStoredAgentTurnMessage(message: CreativeMessage): void {
    const stored = readStoredAgentTurns();
    let changed = false;
    for (const conversationId of Object.keys(stored)) {
      let conversationChanged = false;
      const turns = stored[conversationId].map((turn) => {
        if (turn.message.id !== message.id) return turn;
        conversationChanged = true;
        return { ...turn, message: sanitizeAgentMessageForStorage(message) };
      });
      if (conversationChanged) {
        changed = true;
        stored[conversationId] = turns;
      }
    }
    if (changed) writeStoredAgentTurns(stored);
  }

  /**
   * Save every not-yet-cataloged result of a completed turn into the caller's
   * asset catalog. Results save one at a time (bounded concurrency) and every
   * confirmed `assetId` is pushed to the card through `onUpdate`, so a partial
   * failure keeps the already-saved results marked instead of rolling the
   * whole turn back to "unsaved".
   *
   * @param message - the completed assistant turn.
   * @param onUpdate - receives the card after each confirmed save.
   * @param generationsService - generations service; defaults to the app one.
   * @param artifactSaver - direct-URL saver for results without a generation record.
   * @returns the card with the confirmed catalog identities.
   */
  static async saveToAssets(
    message: CreativeMessage,
    onUpdate?: (message: CreativeMessage) => void,
    generationsService?: AgentsGenerationsSaveServiceLike,
    artifactSaver?: CreativeArtifactSaveServiceLike,
  ): Promise<CreativeMessage> {
    const fallbackGenerationId = message.generationId?.trim();
    const hasSaveableResult = (message.results ?? []).some(
      (result) => !result.assetId && Boolean(
        result.generationId?.trim() || fallbackGenerationId || result.url?.trim(),
      ),
    );
    if (!fallbackGenerationId && !hasSaveableResult) {
      throw new Error(translateCreativeText('agents.creative.service.missingGenerationId'));
    }
    const service = generationsService ?? await loadGenerationsService();
    let next = message;
    for (const result of message.results ?? []) {
      if (result.assetId) continue;
      const generationId = result.generationId?.trim() || fallbackGenerationId;
      let saved: { assetId?: string };
      if (generationId) {
        // One save in flight keeps the catalog write rate bounded.
        saved = await service.saveToAssets({
          generationId,
          resultId: result.resultId,
          title: message.text,
        });
      } else if (result.url?.trim()) {
        saved = await (artifactSaver ?? { saveArtifact: saveCreativeArtifactViaDrive }).saveArtifact({
          url: result.url.trim(),
          kind: result.kind,
          title: message.text,
        });
      } else {
        throw new Error(translateCreativeText('agents.creative.service.missingGenerationId'));
      }
      const assetId = saved.assetId?.trim();
      if (!assetId) {
        throw new Error(translateCreativeText('agents.creative.service.missingAssetId'));
      }
      next = {
        ...next,
        results: (next.results ?? []).map((item) => (
          item.resultId === result.resultId ? { ...item, assetId } : item
        )),
      };
      CreativeService.updateStoredAgentTurnMessage(next);
      onUpdate?.(next);
    }
    return next;
  }

  /** Reads the caller's automatic Drive sync preference. */
  static async getAutoSaveToDrive(): Promise<boolean> {
    const generations = await loadGenerationsService();
    return generations.getAutoSaveToDrive();
  }

  /** Switches automatic Drive sync of generated media on or off. */
  static async setAutoSaveToDrive(enabled: boolean): Promise<boolean> {
    const generations = await loadGenerationsService();
    return generations.setAutoSaveToDrive(enabled);
  }
}
