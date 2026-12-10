import type { CreativeMediaItem, CreativeMessage } from './types';

/**
 * Display labels for the creation modalities the composer can dispatch.
 *
 * Unknown modes fall back to a neutral label instead of leaking a wire enum
 * (`digital_human`, `sound_effects`) into the conversation chrome.
 */
const CREATIVE_MODE_LABELS: Record<string, string> = {
  agent: '智能创作',
  image: '图片生成',
  video: '视频生成',
  music: '音乐生成',
  voice: '配音生成',
  sfx: '音效生成',
  sound_effects: '音效生成',
  digital_human: '数字人视频',
  action: '动作模仿',
};

export function creativeModeLabel(mode: string | undefined): string {
  if (!mode) return '智能创作';
  return CREATIVE_MODE_LABELS[mode] ?? mode;
}

/**
 * Ordered renderable results of one turn.
 *
 * Messages built by the service always carry `media`; this falls back to the
 * legacy per-kind arrays so anywhere a message is assembled by hand still
 * renders, and so older in-memory sessions keep working after a hot reload.
 */
export function resolveCreativeMedia(message: CreativeMessage): CreativeMediaItem[] {
  if (message.media && message.media.length > 0) {
    return message.media.filter((item) => Boolean(item.url));
  }
  const media: CreativeMediaItem[] = [];
  for (const url of message.imageUrls ?? []) {
    if (url) media.push({ kind: 'image', url });
  }
  for (const url of message.videoUrls ?? []) {
    if (url) media.push({ kind: 'video', url });
  }
  for (const url of message.audioUrls ?? []) {
    if (url) media.push({ kind: 'audio', url });
  }
  return media;
}

/** Visual media (image/video) render as tiles; audio renders as a player row. */
export function splitCreativeMedia(media: readonly CreativeMediaItem[]): {
  visual: CreativeMediaItem[];
  audio: CreativeMediaItem[];
} {
  return {
    visual: media.filter((item) => item.kind !== 'audio'),
    audio: media.filter((item) => item.kind === 'audio'),
  };
}

/**
 * Short timestamp for a conversation turn ("今天 10:24" / "12-11 10:24").
 *
 * The conversation had no time at all, so repeated prompts were impossible to
 * tell apart. Invalid or absent timestamps render nothing rather than
 * "Invalid Date".
 */
export function formatCreativeTime(value: string | undefined, now: Date = new Date()): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (input: number) => String(input).padStart(2, '0');
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const sameDay = date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate();
  if (sameDay) return `今天 ${clock}`;
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${clock}`;
}

/**
 * The service falls back to the raw operation type when a record carries no
 * prompt preview. Those values are snake_case wire identifiers, never user
 * copy, and must not be presented as the user's message.
 */
export function isOperationTypeText(text: string | undefined): boolean {
  return Boolean(text && /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/u.test(text.trim()));
}
