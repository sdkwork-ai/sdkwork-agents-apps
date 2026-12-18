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
  assetId?: string;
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
  return Boolean(message.generationId)
    && (message.results ?? []).some((result) => !result.assetId);
}

export interface CreativeSession {
  id: string;
  title: string;
  avatarUrl?: string;
  messages: CreativeMessage[];
  isPinned?: boolean;
}
