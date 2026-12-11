import {
  resolveCreativeCreationType,
  type CreativeCreationTypeDefinition,
  type CreativeCreationTypeId,
} from '@sdkwork/agents-pc-core/sdk/creationTypes';

import type { CreativeMediaItem, CreativeMessage } from './types';

/**
 * The composer's creation families, resolved from whatever a record carries.
 *
 * Three identifiers describe one generation: the composer mode (`sfx`), the
 * wire modality (`video`, `sfx`, ...) and the operation (`avatar_video`,
 * `motion_mimicry`, `sound_effects`, ...). The record only exposes the latter two, so display
 * and replay must normalize them back onto the composer taxonomy — otherwise a
 * sound-effect turn renders as an unknown mode and its "重新生成" action is
 * rejected as "not a generation type".
 */
const MODE_ALIASES: Record<string, CreativeCreationTypeId> = {
  agent: 'agent',
  image: 'image',
  video: 'video',
  music: 'music',
  audio: 'voice',
  voice: 'voice',
  sfx: 'sfx',
  sound_effect: 'sfx',
  sound_effects: 'sfx',
  digital_human: 'digital_human',
  digitalhuman: 'digital_human',
  action: 'action',
  motion_mimicry: 'action',
};

const OPERATION_TO_MODE: Record<string, CreativeCreationTypeId> = {
  text_to_image: 'image',
  image_edit: 'image',
  text_to_video: 'video',
  image_to_video: 'video',
  video_extend: 'video',
  text_to_music: 'music',
  lyrics_to_music: 'music',
  sound_effect: 'sfx',
  sound_effects: 'sfx',
  speech: 'voice',
  transcription: 'voice',
  translation: 'voice',
  avatar: 'digital_human',
  avatar_video: 'digital_human',
  motion_mimicry: 'action',
};

/** Precise operation copy (what the turn actually ran). */
const OPERATION_LABELS: Record<string, string> = {
  text_to_image: '图片生成',
  image_edit: '图片编辑',
  text_to_video: '视频生成',
  image_to_video: '图生视频',
  video_extend: '视频延长',
  text_to_music: '音乐生成',
  lyrics_to_music: '歌词成曲',
  sound_effect: '音效生成',
  sound_effects: '音效生成',
  speech: '语音合成',
  transcription: '语音转写',
  translation: '语音翻译',
  avatar: '数字人',
  avatar_video: '数字人',
  motion_mimicry: '动作模仿',
};

/** Media family that decides the result stage and the pending placeholder. */
export type CreativeMediaFamily = 'image' | 'video' | 'audio';

function normalize(value: string | undefined | null): string | null {
  const trimmed = value?.trim().toLowerCase();
  return trimmed ? trimmed : null;
}

/**
 * Resolves the composer mode of a turn.
 *
 * The operation wins when present: `video` + `avatar` is a digital-human turn,
 * and `sound_effects` is the wire name of the composer's `sfx`.
 */
export function resolveCreativeMode(
  modeOrModality: string | undefined | null,
  operationType?: string | undefined | null,
): CreativeCreationTypeId {
  const operation = normalize(operationType);
  if (operation) {
    const byOperation = OPERATION_TO_MODE[operation];
    if (byOperation) return byOperation;
  }
  const value = normalize(modeOrModality);
  if (value) {
    const byAlias = MODE_ALIASES[value];
    if (byAlias) return byAlias;
  }
  return 'image';
}

/** Shared taxonomy entry (label, icon, card copy) for a turn. */
export function creativeModeDefinition(
  modeOrModality: string | undefined | null,
  operationType?: string | undefined | null,
): CreativeCreationTypeDefinition {
  return resolveCreativeCreationType(resolveCreativeMode(modeOrModality, operationType));
}

export function creativeModeLabel(
  modeOrModality: string | undefined | null,
  operationType?: string | undefined | null,
): string {
  return creativeModeDefinition(modeOrModality, operationType).label;
}

export function creativeOperationLabel(operationType: string | undefined | null): string | null {
  const operation = normalize(operationType);
  if (!operation) return null;
  return OPERATION_LABELS[operation] ?? null;
}

/**
 * Chip copy for a turn: the precise operation when the record names one,
 * otherwise the creation type (`图片编辑` / `图生视频` / `数字人` / `音效生成`).
 */
export function creativeDisplayLabel(
  modeOrModality: string | undefined | null,
  operationType?: string | undefined | null,
): string {
  // Agent mode is an orchestration choice, not an operation; keep its own name
  // while it runs instead of downgrading the chip to the image command it
  // dispatches internally.
  if (normalize(modeOrModality) === 'agent') {
    return creativeModeDefinition('agent').label;
  }
  return creativeOperationLabel(operationType)
    ?? creativeModeDefinition(modeOrModality, operationType).label;
}

/** The result family, so every modality gets the matching stage. */
export function creativeMediaFamily(
  modeOrModality: string | undefined | null,
  operationType?: string | undefined | null,
): CreativeMediaFamily {
  const mode = resolveCreativeMode(modeOrModality, operationType);
  if (mode === 'music' || mode === 'voice' || mode === 'sfx') return 'audio';
  if (mode === 'video' || mode === 'digital_human' || mode === 'action') return 'video';
  return 'image';
}

/** Caption of one audio result row ("音乐" / "配音" / "音效"). */
export function creativeAudioCaption(
  modeOrModality: string | undefined | null,
  operationType?: string | undefined | null,
): string {
  switch (resolveCreativeMode(modeOrModality, operationType)) {
    case 'music':
      return '音乐';
    case 'voice':
      return '配音';
    case 'sfx':
      return '音效';
    default:
      return '音频';
  }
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
