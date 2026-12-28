export type CreativeMediaKind = 'image' | 'video' | 'audio';

/**
 * One renderable result of a generation, in the order the vendor returned it.
 *
 * The per-kind arrays (`imageUrls`, `videoUrls`, `audioUrls`) are retained for
 * callers that only need one family, but they lose the interleaved order of a
 * mixed result set and made it impossible to render video/audio at all. The
 * ordered list is what the conversation surface renders.
 */
export interface CreativeMediaItem {
  kind: CreativeMediaKind;
  url: string;
}

/**
 * Asset-catalog state of one generation result behind an assistant turn.
 * `assetId` is set once the result lives in the caller's `sdkwork-assets`
 * catalog (server auto-save on completion, or the manual save action).
 */
export interface CreativeResultAssetState {
  resultId: string;
  kind: CreativeMediaKind;
  /**
   * Generations record that owns this result. An agent turn can call the
   * media tools several times, so results on one turn may come from different
   * generation records; the save action needs the per-result id.
   */
  generationId?: string;
  assetId?: string;
  /**
   * Direct media URL for results produced outside the generations record
   * pipeline (for example an opt-in built-in media tool artifact). The save
   * action imports this URL into Drive and the asset catalog instead of
   * calling `save_to_assets`.
   */
  url?: string;
  /**
   * Expiry of the provider-hosted URL (`resourceSnapshot.expiresAt`). While a
   * result is not saved into assets the provider link can expire; the message
   * card warns the user before that happens.
   */
  expiresAt?: string;
}

export interface CreativeMessage {
  id: string;
  role: 'user' | 'assistant';
  text?: string;
  /** ISO timestamp of the record (or of the local turn while it is in flight). */
  createdAt?: string;
  stage?: 'thinking' | 'loading' | 'completed' | 'failed';
  progress?: number;
  /** Status chip text while generating ("排队中" / "生成中"); replaces the
   * fabricated percentage, which no backend progress field ever backed. */
  stageLabel?: string;
  /** Terminal failure copy for a reloaded failed/canceled record. */
  errorText?: string;
  /**
   * The user turn carried no prompt preview. The generations record only
   * exposes `promptPreview` (capped by the server), so a legacy or direct-API
   * record can have none; the transcript says so instead of showing the raw
   * operation type as if it were the user's words.
   */
  promptMissing?: boolean;
  /** First reference upload, shown dimmed as the generation preview while
   * the command is running. The vendor result replaces it on completion. */
  previewUrl?: string;
  /** Ordered image/video/audio results of a completed turn. */
  media?: CreativeMediaItem[];
  /**
   * A completed turn whose result URLs were deliberately deferred by the
   * sidebar read. The conversation shows a loading state for it instead of the
   * "no results" notice until the per-session load resolves the media.
   */
  mediaPending?: boolean;
  imageUrl?: string;
  imageUrls?: string[];
  videoUrl?: string;
  videoUrls?: string[];
  /** Music / voice / sound-effect results (audio media). */
  audioUrl?: string;
  audioUrls?: string[];
  suggestions?: string[];
  mode?: string;
  /** Exact operation the turn ran (`image_edit`, `avatar_video`, `motion_mimicry`, …). */
  operationType?: string;
  modelInfo?: string;
  /** Generations record behind this turn; the handle the asset actions use. */
  generationId?: string;
  /** Per-result asset-catalog state of a completed turn. */
  results?: CreativeResultAssetState[];
  /**
   * Composer settings that produced the turn, kept so "regenerate" replays the
   * same model, output parameters and reference assets — and so the agent-mode
   * host runner receives the orchestration / media model choices.
   */
  settings?: Record<string, unknown>;
}

/** Whether a completed turn has every result saved to the asset catalog. */
export function isSavedToAssets(message: CreativeMessage): boolean {
  const results = message.results ?? [];
  return results.length > 0 && results.every((result) => Boolean(result.assetId));
}

/** Whether a completed turn still has results the user can save by hand. */
export function hasUnsavedResults(message: CreativeMessage): boolean {
  return (message.results ?? []).some((result) => (
    !result.assetId
    && Boolean(result.generationId?.trim() || message.generationId?.trim() || result.url?.trim())
  ));
}

/** Window before a provider URL expiry in which the card warns (24 hours). */
export const CREATIVE_RESULT_EXPIRING_WINDOW_MS = 24 * 60 * 60 * 1000;

export type CreativeResultExpiryState = 'valid' | 'expiring' | 'expired';

export interface CreativeResultExpiry {
  expiresAt: string;
  state: CreativeResultExpiryState;
}

/**
 * Reads the provider URL expiry of one generation result.
 *
 * The expiry lives inside `resourceSnapshot.expiresAt` (or the assets-spec
 * spelling `resourceSnapshot.access.expiresAt`). The generated SDK media type
 * does not declare the newer field yet, so the snapshot is narrowed
 * defensively.
 */
export function readCreativeResultExpiresAt(
  result:
    | { expiresAt?: string; resourceSnapshot?: unknown }
    | null
    | undefined,
): string | undefined {
  if (!result) return undefined;
  if (typeof result.expiresAt === 'string' && result.expiresAt.trim()) {
    return result.expiresAt.trim();
  }
  const snapshot = result.resourceSnapshot;
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
    return undefined;
  }
  const record = snapshot as Record<string, unknown>;
  if (typeof record.expiresAt === 'string' && record.expiresAt.trim()) {
    return record.expiresAt.trim();
  }
  const access = record.access;
  if (access && typeof access === 'object' && !Array.isArray(access)) {
    const nested = (access as Record<string, unknown>).expiresAt;
    if (typeof nested === 'string' && nested.trim()) {
      return nested.trim();
    }
  }
  return undefined;
}

/**
 * Earliest provider URL expiry among the turn's results still not saved to
 * assets. A saved result has an asset/drive identity and no longer depends on
 * the expiring provider URL, so it is ignored here.
 */
export function readCreativeUnsavedResultExpiry(
  message: Pick<CreativeMessage, 'results'>,
  nowMs: number = Date.now(),
): CreativeResultExpiry | undefined {
  let earliest: { at: number; expiresAt: string } | undefined;
  for (const result of message.results ?? []) {
    if (result.assetId) continue;
    const expiresAt = result.expiresAt?.trim();
    if (!expiresAt) continue;
    const at = Date.parse(expiresAt);
    if (!Number.isFinite(at)) continue;
    if (!earliest || at < earliest.at) {
      earliest = { at, expiresAt };
    }
  }
  if (!earliest) return undefined;
  const state: CreativeResultExpiryState =
    earliest.at <= nowMs
      ? 'expired'
      : earliest.at - nowMs <= CREATIVE_RESULT_EXPIRING_WINDOW_MS
        ? 'expiring'
        : 'valid';
  return { expiresAt: earliest.expiresAt, state };
}

/** Local, compact rendering of an expiry instant for the result card. */
export function formatCreativeResultExpiry(expiresAt: string): string {
  const time = Date.parse(expiresAt);
  if (!Number.isFinite(time)) return expiresAt;
  return new Date(time).toLocaleString();
}

export interface CreativeSession {
  id: string;
  title: string;
  avatarUrl?: string;
  messages: CreativeMessage[];
  isPinned?: boolean;
  /** Managed Agents session backing an Agent Mode conversation, when known. */
  agentSessionId?: string;
  /** True when the sidebar listed a server-side Agent conversation not loaded yet. */
  agentHistoryPending?: boolean;
}
