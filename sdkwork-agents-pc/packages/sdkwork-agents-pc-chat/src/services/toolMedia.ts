/**
 * Media extraction and progress labeling for chat tool calls.
 *
 * Two tool families carry media results in the turn loop:
 * - `mcp__generations__*` (built-in generations MCP): result payload is
 *   `{generation: {modality, ...}, results: [{resourceSnapshot: {kind, url}}], mediaUrls: [...]}`.
 * - media family tools (`image.*`, `video.*`, `audio.*`, `music.*`): result
 *   payload is `{taskId, status, items: [{kind, url}]}`.
 *
 * The parsers are pure so the tool-card state machine (placeholder → result)
 * is testable without React.
 */

export type ToolMediaKind = 'image' | 'video' | 'audio';

export interface ToolMedia {
  kind: ToolMediaKind;
  url: string;
}

/** Maps a tool id to the media kind its results render as (null = not media). */
export function toolMediaKind(toolId: string): ToolMediaKind | null {
  const name = toolId.toLowerCase();
  if (name.includes('image')) return 'image';
  if (name.includes('video')) return 'video';
  if (/(audio|speech|voice|music|sound)/.test(name)) return 'audio';
  return null;
}

function normalizeKind(raw: unknown, fallback: ToolMediaKind): ToolMediaKind {
  const value = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (value === 'image') return 'image';
  if (value === 'video') return 'video';
  if (/(audio|voice|speech|music|sound|sfx)/.test(value)) return 'audio';
  return fallback;
}

function dedupeUrls(items: ToolMedia[]): ToolMedia[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!item.url || seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
}

/**
 * Extracts renderable media from one tool-result payload (raw JSON string or
 * already-parsed object). Returns an empty list for non-media tools, empty
 * payloads, or unparsable JSON — the caller renders the JSON summary instead.
 */
function readRecord(value: unknown): Record<string, unknown> | undefined {
  return value != null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function readMediaUrl(record: Record<string, unknown>): string {
  const snapshot = readRecord(record.resourceSnapshot);
  for (const candidate of [
    record.url,
    record.publicUrl,
    record.contentUrl,
    record.uri,
    snapshot?.url,
    snapshot?.publicUrl,
  ]) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return '';
}

export function extractToolMedia(toolId: string, result: unknown): ToolMedia[] {
  const fallbackKind = toolMediaKind(toolId);
  if (fallbackKind == null) return [];
  let payload: unknown = result;
  if (typeof result === 'string') {
    try {
      payload = JSON.parse(result);
    } catch {
      return [];
    }
  }
  if (payload == null || typeof payload !== 'object') return [];
  const root = payload as Record<string, unknown>;

  const items: ToolMedia[] = [];

  const appendEntries = (
    entries: unknown[],
    entryFallbackKind: ToolMediaKind,
    preferResultType: boolean,
  ): void => {
    for (const entry of entries) {
      const record = readRecord(entry);
      if (!record) continue;
      const snapshot = readRecord(record.resourceSnapshot);
      const url = readMediaUrl(record);
      if (!url) continue;
      const kindSignal = preferResultType
        ? (record.resultType ?? record.kind ?? snapshot?.kind ?? snapshot?.mimeType)
        : (record.kind ?? record.resultType ?? snapshot?.kind ?? snapshot?.mimeType);
      items.push({ kind: normalizeKind(kindSignal, entryFallbackKind), url });
    }
  };

  // Media family shape: `{items: [{kind, url}]}`.
  if (Array.isArray(root.items)) appendEntries(root.items, fallbackKind, false);

  // Generations shape: `{results: [{resourceSnapshot: {kind, url}}]}`.
  if (Array.isArray(root.results)) appendEntries(root.results, fallbackKind, true);

  // Built-in media tool collection shapes.
  if (Array.isArray(root.images)) appendEntries(root.images, 'image', false);
  if (Array.isArray(root.videos)) appendEntries(root.videos, 'video', false);
  if (Array.isArray(root.tracks)) appendEntries(root.tracks, 'audio', false);

  // Single-resource output (`MediaResource` or a task retrieve): `{kind, url}`
  // or `{taskId, status, contentUrl}`.
  if (items.length === 0) {
    const directUrl = readMediaUrl(root);
    if (directUrl) {
      items.push({ kind: normalizeKind(root.kind, fallbackKind), url: directUrl });
    }
  }

  // Generations convenience list: `{mediaUrls: [...]}` (kind from the tool).
  if (Array.isArray(root.mediaUrls) && items.length === 0) {
    for (const url of root.mediaUrls) {
      if (typeof url !== 'string' || !url.trim()) continue;
      items.push({ kind: fallbackKind, url: url.trim() });
    }
  }

  return dedupeUrls(items);
}

/** i18n key of the in-progress placeholder label for one tool. */
export function toolProgressKey(toolId: string): string | null {
  const kind = toolMediaKind(toolId);
  switch (kind) {
    case 'image':
      return 'toolProgress.image';
    case 'video':
      return 'toolProgress.video';
    case 'audio':
      return 'toolProgress.audio';
    default:
      return null;
  }
}

/** Fallback (zh-CN) placeholder label when the i18n bundle lacks the key. */
export const TOOL_PROGRESS_DEFAULTS: Record<string, string> = {
  'toolProgress.image': '图片生成中…',
  'toolProgress.video': '视频生成中…',
  'toolProgress.audio': '音频合成中…',
};

/** Fallback (zh-CN) completed label prefix, e.g. `toolDone.image` → 图片已生成. */
export const TOOL_DONE_DEFAULTS: Record<string, string> = {
  'toolDone.image': '图片已生成',
  'toolDone.video': '视频已生成',
  'toolDone.audio': '音频已生成',
};
