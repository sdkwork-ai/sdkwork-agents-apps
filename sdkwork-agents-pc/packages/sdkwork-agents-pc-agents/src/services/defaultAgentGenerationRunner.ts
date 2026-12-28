/**
 * Default host runner for the Creative "Agent 模式" submit.
 *
 * The Cloud Router portal injects its own runner carrying portal-specific
 * credential/session wiring. The standalone Agents PC app still needs the same
 * managed conversation runtime for Agent Mode; otherwise the creative page
 * falls back to an assisted-image generation and silently drops the agent
 * loop. This module wires the app's own `agentService` / `agentChatService`
 * into the `AgentGenerationRunner` contract.
 */
import type {
  AgentGenerationArtifact,
  AgentGenerationRunner,
  AgentGenerationUpdate,
} from '@sdkwork/agents-pc-core/sdk/agentGenerationPort';
import { creativeAgentSessionSource } from '@sdkwork/agents-pc-core/sdk/creativeAgentHistoryPort';
import { readAppSdkSessionTokens } from '@sdkwork/agents-pc-core/session';
import { extractToolMedia, type ToolMedia } from '@sdkwork/agents-pc-chat';

import { agentChatService } from './AgentChatService';
import { agentService } from './AgentService';

/** Reserved platform-managed conversation agent id (shared with Cloud Router). */
export const DEFAULT_AGENT_GENERATION_AGENT_ID = 'agent.chat.default';

const MAX_SESSION_CACHE_ENTRIES = 200;
const MAX_INLINE_REFERENCE_URL_CHARS = 2048;

interface ToolEventLike {
  phase?: 'start' | 'delta' | 'stop';
  toolCallId?: string;
  toolName?: string;
  result?: string;
  isError?: boolean;
}

const sessionCache = new Map<string, string>();

/** Test seam: clear the conversation → agent-session map. */
export function resetDefaultAgentGenerationSessionsForTests(): void {
  sessionCache.clear();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function readStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value
        .map((entry) => readString(entry))
        .filter((entry): entry is string => Boolean(entry))
    : [];
}

function formatValue(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value.trim() ? value.trim() : undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value) && value.length > 0) {
    const entries = value.map(formatValue).filter((entry): entry is string => Boolean(entry));
    return entries.length > 0 ? entries.join('/') : undefined;
  }
  return undefined;
}

function referenceUrl(record: Record<string, unknown>): string | undefined {
  const resource = isRecord(record.resource) ? record.resource : record;
  const url = readString(resource.url)
    ?? readString(resource.publicUrl)
    ?? readString(resource.uri);
  if (!url) {
    return undefined;
  }
  if (url.length <= MAX_INLINE_REFERENCE_URL_CHARS) {
    return url;
  }
  return url.startsWith('data:')
    ? '[inline data URL omitted because it exceeds the prompt budget]'
    : url;
}

/**
 * Builds the turn content sent to the managed agent runtime.
 *
 * The composer snapshot is not part of the turn wire contract, so it is
 * appended as a compact context block after the verbatim user prompt.
 */
export function buildDefaultAgentTurnContent(
  prompt: string,
  settings: Record<string, unknown>,
): string {
  const lines: string[] = [];
  const imageModels = readStringArray(settings.agentImageModels);
  const videoModels = readStringArray(settings.agentVideoModels);
  if (imageModels.length > 0) {
    lines.push(`- Preferred image generation models: ${imageModels.join(', ')}`);
  }
  if (videoModels.length > 0) {
    lines.push(`- Preferred video generation models: ${videoModels.join(', ')}`);
  }

  const configEntries: string[] = [];
  for (const key of [
    'ratio',
    'resolution',
    'duration',
    'count',
    'audio',
    'voiceId',
    'loop',
    'imageWidth',
    'imageHeight',
    'lyrics',
    'instrumental',
    'generationMode',
    'videoMode',
  ]) {
    const value = settings[key];
    if (typeof value === 'string' && value.trim() === '智能') {
      continue;
    }
    const formatted = formatValue(value);
    if (formatted) {
      configEntries.push(`${key}=${formatted}`);
    }
  }
  if (isRecord(settings.generationConfig)) {
    for (const [key, value] of Object.entries(settings.generationConfig)) {
      const formatted = formatValue(value);
      if (formatted) {
        configEntries.push(`${key}=${formatted}`);
      }
    }
  }
  if (configEntries.length > 0) {
    lines.push(`- Generation parameters: ${configEntries.join(', ')}`);
  }

  const seen = new Set<string>();
  const appendReference = (entry: unknown): void => {
    if (!isRecord(entry)) {
      return;
    }
    const url = referenceUrl(entry);
    if (!url || seen.has(url)) {
      return;
    }
    seen.add(url);
    const kind = readString(entry.kind) ?? 'asset';
    const role = readString(entry.role);
    const name = readString(entry.name) ?? readString(entry.fileName);
    const label = [role, kind].filter(Boolean).join('/');
    lines.push(`- Reference ${label}${name ? ` "${name}"` : ''}: ${url}`);
  };
  for (const entry of Array.isArray(settings.referenceAssets) ? settings.referenceAssets : []) {
    appendReference(entry);
  }
  for (const entry of Array.isArray(settings.referenceImages) ? settings.referenceImages : []) {
    appendReference(entry);
  }
  for (const entry of Array.isArray(settings.mediaResources) ? settings.mediaResources : []) {
    appendReference(entry);
  }

  if (lines.length === 0) {
    return prompt;
  }
  return `${prompt}\n\n[Playground composition context]\n${lines.join('\n')}`;
}

function normalizeArtifactKind(raw: string | undefined, fallback: AgentGenerationArtifact['kind']): AgentGenerationArtifact['kind'] {
  const value = (raw ?? '').trim().toLowerCase();
  if (value.includes('video')) return 'video';
  if (/(audio|music|sfx|voice|sound|speech)/u.test(value)) return 'audio';
  if (value.includes('image')) return 'image';
  return fallback;
}

function readRecordUrl(record: Record<string, unknown>): string | undefined {
  const snapshot = isRecord(record.resourceSnapshot) ? record.resourceSnapshot : undefined;
  return readString(record.url)
    ?? readString(record.publicUrl)
    ?? readString(record.contentUrl)
    ?? readString(record.uri)
    ?? (snapshot ? readString(snapshot.url) ?? readString(snapshot.publicUrl) : undefined);
}

function readIdentity(record: Record<string, unknown>, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return undefined;
}

/**
 * Extracts media artifacts including generation/result/asset identities so an
 * Agent Mode turn can be saved into the asset catalog or rehydrated later.
 */
export function extractDefaultAgentArtifacts(
  toolName: string | undefined,
  result: unknown,
): AgentGenerationArtifact[] {
  const media: ToolMedia[] = extractToolMedia(toolName ?? '', result);
  if (media.length === 0) {
    return [];
  }
  let payload: unknown = result;
  if (typeof result === 'string') {
    try {
      payload = JSON.parse(result);
    } catch {
      payload = undefined;
    }
  }
  if (!isRecord(payload)) {
    return media.map((item) => ({ kind: item.kind, url: item.url }));
  }
  const root = payload;
  const generation = isRecord(root.generation) ? root.generation : undefined;
  const rootGenerationId = readIdentity(root, ['generationId', 'generation_id'])
    ?? (generation ? readIdentity(generation, ['id', 'generationId', 'generation_id']) : undefined);
  const metadataByUrl = new Map<string, Pick<AgentGenerationArtifact, 'generationId' | 'resultId' | 'assetId'>>();
  const remember = (record: Record<string, unknown>, inheritedGenerationId?: string): void => {
    const url = readRecordUrl(record);
    if (!url) return;
    const generationId = readIdentity(record, ['generationId', 'generation_id']) ?? inheritedGenerationId;
    const resultId = readIdentity(record, ['resultId', 'id']);
    const assetId = readIdentity(record, ['assetId', 'savedAssetId']);
    metadataByUrl.set(url, {
      ...(generationId ? { generationId } : {}),
      ...(resultId ? { resultId } : {}),
      ...(assetId ? { assetId } : {}),
    });
  };
  for (const key of ['results', 'items', 'images', 'videos', 'tracks']) {
    const entries = root[key];
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      if (isRecord(entry)) remember(entry, rootGenerationId);
    }
  }
  if (Array.isArray(root.mediaUrls)) {
    for (const url of root.mediaUrls) {
      if (typeof url === 'string' && url.trim()) {
        const trimmed = url.trim();
        if (!metadataByUrl.has(trimmed)) {
          metadataByUrl.set(trimmed, rootGenerationId ? { generationId: rootGenerationId } : {});
        }
      }
    }
  }
  if (metadataByUrl.size === 0) {
    remember(root);
  }
  return media.map((item) => ({
    kind: item.kind,
    url: item.url,
    ...(metadataByUrl.get(item.url) ?? {}),
  }));
}

function sessionCacheKey(conversationId: string): string {
  const context = readAppSdkSessionTokens()?.context;
  return [
    context?.tenantId ?? '',
    context?.userId ?? '',
    context?.loginScope ?? '',
    context?.organizationId ?? '',
    conversationId,
  ].join('\u0000');
}

function rememberSession(key: string, sessionId: string): void {
  if (sessionCache.has(key)) sessionCache.delete(key);
  sessionCache.set(key, sessionId);
  while (sessionCache.size > MAX_SESSION_CACHE_ENTRIES) {
    const oldest = sessionCache.keys().next().value as string | undefined;
    if (oldest === undefined) break;
    sessionCache.delete(oldest);
  }
}

function sessionTitle(prompt: string): string {
  const compact = prompt.replace(/\s+/gu, ' ').trim();
  return compact.length > 60 ? `${compact.slice(0, 57)}...` : compact || 'Playground agent';
}

function readErrorStatus(error: unknown): number | undefined {
  if (!isRecord(error)) return undefined;
  const candidate = error.status ?? error.statusCode ?? error.httpStatus;
  if (typeof candidate === 'number' && Number.isFinite(candidate)) return candidate;
  if (typeof candidate === 'string' && /^\d+$/u.test(candidate.trim())) return Number(candidate.trim());
  for (const key of ['problem', 'response', 'body']) {
    const nested = readErrorStatus(error[key]);
    if (nested !== undefined) return nested;
  }
  return undefined;
}

function readErrorCode(error: unknown): string | undefined {
  if (!isRecord(error)) return undefined;
  if (typeof error.code === 'number' && Number.isFinite(error.code)) return String(error.code);
  if (typeof error.code === 'string' && error.code.trim()) return error.code.trim();
  for (const key of ['problem', 'response', 'body']) {
    const nested = readErrorCode(error[key]);
    if (nested) return nested;
  }
  return undefined;
}

function isMissingSessionError(error: unknown): boolean {
  return readErrorStatus(error) === 404 || readErrorCode(error) === '40401';
}

async function ensureDefaultAgent(model: string | undefined): Promise<void> {
  const existing = await agentService.getAgent(DEFAULT_AGENT_GENERATION_AGENT_ID);
  if (existing) {
    return;
  }
  try {
    await agentService.createAgent({
      id: DEFAULT_AGENT_GENERATION_AGENT_ID,
      name: 'SDKWork Agents',
      description: 'SDKWork Agents PC built-in conversational assistant.',
      type: 'normal',
      model: model ?? '',
      welcomeMessage: 'How can I help?',
      visibility: 'tenant',
    });
  } catch (error) {
    const provisioned = await agentService.getAgent(DEFAULT_AGENT_GENERATION_AGENT_ID).catch(() => null);
    if (!provisioned) {
      throw error;
    }
  }
}

function appendArtifacts(
  target: AgentGenerationArtifact[],
  additions: readonly AgentGenerationArtifact[],
): boolean {
  let changed = false;
  for (const addition of additions) {
    if (!addition.url) continue;
    if (target.some((item) => item.kind === addition.kind && item.url === addition.url)) continue;
    target.push(addition);
    changed = true;
  }
  return changed;
}

/** Creates the default managed-runtime runner used by the standalone app. */
export function createDefaultAgentGenerationRunner(): AgentGenerationRunner {
  return async (request, onUpdate) => {
    const prompt = request.prompt.trim();
    if (!prompt) {
      throw new Error('Generation agent prompt is required');
    }
    const settings = isRecord(request.settings) ? request.settings : {};
    const model = readString(settings.agentLlmModel);
    const content = buildDefaultAgentTurnContent(prompt, settings);
    const baseUpdate: AgentGenerationUpdate = {
      ...(model ? { modelInfo: model } : {}),
    };
    onUpdate({ ...baseUpdate, stage: 'thinking', progress: 0 });

    await ensureDefaultAgent(model);

    const conversationId = readString(request.conversationId);
    const cacheKey = conversationId ? sessionCacheKey(conversationId) : undefined;
    let sessionId = cacheKey ? sessionCache.get(cacheKey) : undefined;
    let reusedSession = Boolean(sessionId);
    if (!sessionId) {
      const created = await agentChatService.createSessionSummary(
        DEFAULT_AGENT_GENERATION_AGENT_ID,
        sessionTitle(prompt),
        creativeAgentSessionSource(conversationId),
      );
      sessionId = created.id;
      if (cacheKey) rememberSession(cacheKey, sessionId);
    }

    let streamedText = '';
    const streamedArtifacts: AgentGenerationArtifact[] = [];
    const toolNames = new Map<string, string>();

    const runAttempt = async (attemptSessionId: string) => {
      streamedText = '';
      streamedArtifacts.length = 0;
      toolNames.clear();
      return agentChatService.sendMessageStream(
        DEFAULT_AGENT_GENERATION_AGENT_ID,
        attemptSessionId,
        content,
        model,
        undefined,
        (delta: string) => {
          if (!delta) return;
          streamedText += delta;
          onUpdate({
            ...baseUpdate,
            stage: 'loading',
            text: streamedText,
            ...(streamedArtifacts.length > 0 ? { artifacts: [...streamedArtifacts] } : {}),
          });
        },
        undefined,
        undefined,
        (event: ToolEventLike) => {
          const callId = event.toolCallId?.trim();
          const explicitName = event.toolName?.trim();
          if (callId && explicitName) toolNames.set(callId, explicitName);
          if (event.phase === 'start') {
            onUpdate({
              ...baseUpdate,
              stage: 'loading',
              ...(streamedText ? { text: streamedText } : {}),
              ...(streamedArtifacts.length > 0 ? { artifacts: [...streamedArtifacts] } : {}),
            });
            return;
          }
          if (event.phase !== 'stop' || event.isError || !event.result) return;
          const toolName = explicitName ?? (callId ? toolNames.get(callId) : undefined);
          const additions = extractDefaultAgentArtifacts(toolName, event.result);
          if (!appendArtifacts(streamedArtifacts, additions)) return;
          onUpdate({
            ...baseUpdate,
            stage: 'loading',
            ...(streamedText ? { text: streamedText } : {}),
            artifacts: [...streamedArtifacts],
          });
        },
      );
    };

    let message: { content: string };
    try {
      message = await runAttempt(sessionId);
    } catch (error) {
      if (!reusedSession || !cacheKey || !isMissingSessionError(error)) {
        throw error;
      }
      sessionCache.delete(cacheKey);
      reusedSession = false;
      const recreated = await agentChatService.createSessionSummary(
        DEFAULT_AGENT_GENERATION_AGENT_ID,
        sessionTitle(prompt),
        creativeAgentSessionSource(conversationId),
      );
      sessionId = recreated.id;
      rememberSession(cacheKey, sessionId);
      message = await runAttempt(sessionId);
    }

    const finalArtifacts = streamedArtifacts.map((artifact) => ({ ...artifact }));
    const finalText = readString(message?.content) ?? readString(streamedText);
    const result = {
      ...baseUpdate,
      stage: 'completed' as const,
      progress: 100,
      artifacts: finalArtifacts,
      ...(finalText ? { text: finalText } : {}),
    };
    onUpdate(result);
    return result;
  };
}
