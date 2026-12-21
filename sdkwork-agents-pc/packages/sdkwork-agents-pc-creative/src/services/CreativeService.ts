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
function agentMediaFields(
  artifacts: readonly AgentGenerationArtifact[],
): Pick<
  CreativeMessage,
  'media' | 'imageUrl' | 'imageUrls' | 'videoUrl' | 'videoUrls' | 'audioUrl' | 'audioUrls' | 'results'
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
  return {
    media,
    imageUrl: imageUrls[0],
    imageUrls,
    videoUrl: videoUrls[0],
    videoUrls,
    audioUrl: audioUrls[0],
    audioUrls,
    results: artifacts
      .filter((artifact) => Boolean(artifact.resultId?.trim()))
      .map((artifact) => ({
        resultId: artifact.resultId!.trim(),
        kind: artifact.kind,
        ...(artifact.assetId?.trim() ? { assetId: artifact.assetId.trim() } : {}),
      })),
  };
}

/** The slice of the generations service the conversation builder consumes. */
interface AgentsGenerationsServiceLike {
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
/** Kept prompts are only a display/replay cache; cap the account-scoped map. */
const RECORD_PROMPTS_LIMIT = 200;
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
    // Result URLs resolve per record in parallel; sequential awaits made a
    // long conversation's load linear in its turn count. The sidebar list
    // defers media to the per-session load so a full history read costs list
    // queries only; only the session the user actually opens pays the
    // per-turn result fetches.
    const mediaByRecord = new Map<string, GenerationMediaResult[]>();
    if (options.resolveMedia !== false) {
      await Promise.all(turns
        .filter((record) => record.status === 'succeeded')
        .map(async (record) => {
          const media = await generationsService
            .listMediaResults(record.id)
            .catch(() => [] as GenerationMediaResult[]);
          mediaByRecord.set(record.id, media);
        }));
    }
    const messages: CreativeMessage[] = [];
    for (const record of turns) {
      const media = mediaByRecord.get(record.id) ?? [];
      const storedPrompt = CreativeSessionStore.promptFor(record.id);
      const promptPreview = record.promptPreview?.trim();
      const prompt = storedPrompt || promptPreview || record.operationType;
      messages.push({
        id: `${record.id}-prompt`,
        role: 'user',
        text: prompt,
        createdAt: record.createdAt,
        promptMissing: !storedPrompt && !promptPreview,
      });
      const assistantMessage = toAssistantMessage(record, media, record.id, prompt);
      messages.push(
        options.resolveMedia === false && assistantMessage.stage === 'completed'
          ? { ...assistantMessage, mediaPending: true }
          : assistantMessage,
      );
    }
    const firstPrompt = turns[0]?.promptPreview || '';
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
  static async loadSession(conversationId: string): Promise<CreativeSession | null> {
    try {
      const generationsService = await loadGenerationsService();
      const page = await generationsService.listRecords({
        pageSize: 100,
        conversationId,
      });
      return await CreativeService.buildConversationSession(
        generationsService,
        conversationId,
        page.items,
      );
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
      // The keyset cursor works, so the sidebar can read the whole history:
      // a single page used to hide conversations older than the page window
      // from the list entirely.
      const records: GenerationRecord[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < GET_SESSIONS_MAX_PAGES; page += 1) {
        const result = await generationsService.listRecords({
          pageSize: 100,
          ...(cursor ? { cursor } : {}),
        });
        records.push(...result.items);
        cursor = result.nextCursor;
        if (!cursor) break;
      }
      const groups = new Map<string, GenerationRecord[]>();
      for (const record of records) {
        const conversationId = record.conversationId?.trim() || `legacy:${record.id}`;
        const bucket = groups.get(conversationId);
        if (bucket) bucket.push(record);
        else groups.set(conversationId, [record]);
      }
      // Groups inherit the page's newest-first order; the first group is the
      // conversation the view opens, and the only one that pays the media
      // fetches at startup.
      const sessions: CreativeSession[] = [];
      let newestConversation = true;
      for (const [conversationId, groupRecords] of groups) {
        const session = await CreativeService.buildConversationSession(
          generationsService,
          conversationId,
          groupRecords,
          { resolveMedia: newestConversation },
        );
        newestConversation = false;
        if (session) sessions.push(session);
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
    const pendingMessage: CreativeMessage = {
      id: uuid(),
      role: 'assistant',
      text: prompt,
      stage: 'thinking',
      progress: 0,
      stageLabel: translateCreativeText('agents.creative.service.queued'),
      previewUrl: options.previewImageUrl,
      mode: resolveCreativeCreationType(mode).id,
      operationType: dispatch.operationType,
      modelInfo: resolvedModelLabel ?? `SDKWork ${creativeModeLabel(mode, dispatch.operationType)}`,
      imageUrls: [],
      videoUrls: [],
      audioUrls: [],
    };
    onUpdate(pendingMessage);

    const command = await generationsService.create({
      modality,
      operationType: dispatch.operationType,
      prompt,
      ...(options.conversationId?.trim()
        ? { conversationId: options.conversationId.trim() }
        : {}),
      ...(resolvedModel ? { model: resolvedModel } : {}),
      ...(commandParameters ? { parameters: commandParameters } : {}),
      ...(options.commandInputAssetIds?.length
        ? { inputAssetIds: options.commandInputAssetIds }
        : {}),
    });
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
    // Keep the submitted prompt: the record only stores a capped preview, and
    // a reloaded turn must show (and be able to replay) what the user wrote.
    CreativeSessionStore.rememberPrompt(record.id, prompt);
    const finalMessage = toAssistantMessage(record, media, pendingMessage.id, prompt);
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
    const pendingMessage: CreativeMessage = {
      id: uuid(),
      role: 'assistant',
      text: prompt,
      stage: 'thinking',
      progress: 0,
      stageLabel: translateCreativeText('agents.creative.service.queued'),
      previewUrl: options.previewImageUrl,
      mode: 'agent',
      ...(agentModel ? { modelInfo: agentModel } : {}),
      imageUrls: [],
      videoUrls: [],
      audioUrls: [],
      ...(options.replaySettings ? { settings: options.replaySettings } : {}),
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
        settings: options.replaySettings ?? {},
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
      ...(options.replaySettings ? { settings: options.replaySettings } : {}),
    };
    onUpdate(finalMessage);
    return finalMessage;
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
   * @returns the card with the confirmed catalog identities.
   */
  static async saveToAssets(
    message: CreativeMessage,
    onUpdate?: (message: CreativeMessage) => void,
    generationsService?: AgentsGenerationsSaveServiceLike,
  ): Promise<CreativeMessage> {
    if (!message.generationId?.trim()) {
      throw new Error(translateCreativeText('agents.creative.service.missingGenerationId'));
    }
    const service = generationsService ?? await loadGenerationsService();
    const generationId = message.generationId.trim();
    let next = message;
    for (const result of message.results ?? []) {
      if (result.assetId) continue;
      // One save in flight keeps the catalog write rate bounded.
      const saved = await service.saveToAssets({
        generationId,
        resultId: result.resultId,
        title: message.text,
      });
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
