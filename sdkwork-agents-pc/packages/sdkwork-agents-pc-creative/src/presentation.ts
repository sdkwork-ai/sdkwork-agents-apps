import {
  resolveCreativeCreationType,
  type CreativeCreationTypeDefinition,
  type CreativeCreationTypeId,
} from '@sdkwork/agents-pc-core/sdk/creationTypes';

import { translateCreativeText } from './i18n';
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
const OPERATION_LABEL_KEYS: Record<string, string> = {
  text_to_image: 'agents.creative.operation.text_to_image',
  image_edit: 'agents.creative.operation.image_edit',
  text_to_video: 'agents.creative.operation.text_to_video',
  image_to_video: 'agents.creative.operation.image_to_video',
  video_extend: 'agents.creative.operation.video_extend',
  text_to_music: 'agents.creative.operation.text_to_music',
  lyrics_to_music: 'agents.creative.operation.lyrics_to_music',
  sound_effect: 'agents.creative.operation.sound_effect',
  sound_effects: 'agents.creative.operation.sound_effects',
  speech: 'agents.creative.operation.speech',
  transcription: 'agents.creative.operation.transcription',
  translation: 'agents.creative.operation.translation',
  avatar: 'agents.creative.operation.avatar',
  avatar_video: 'agents.creative.operation.avatar_video',
  motion_mimicry: 'agents.creative.operation.motion_mimicry',
};

/** Creation-family label keys, resolved at render time. */
const MODE_LABEL_KEYS: Record<string, string> = {
  image: 'agents.creative.mode.image',
  video: 'agents.creative.mode.video',
  music: 'agents.creative.mode.music',
  voice: 'agents.creative.mode.voice',
  sfx: 'agents.creative.mode.sfx',
  digital_human: 'agents.creative.mode.digital_human',
  action: 'agents.creative.mode.action',
  agent: 'agents.creative.mode.agent',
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
  const definition = creativeModeDefinition(modeOrModality, operationType);
  const key = MODE_LABEL_KEYS[definition.id];
  return key ? translateCreativeText(key) : definition.label;
}

export function creativeOperationLabel(operationType: string | undefined | null): string | null {
  const operation = normalize(operationType);
  if (!operation) return null;
  const key = OPERATION_LABEL_KEYS[operation];
  return key ? translateCreativeText(key) : null;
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
    return creativeModeLabel('agent');
  }
  return creativeOperationLabel(operationType)
    ?? creativeModeLabel(modeOrModality, operationType);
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

/** Audio result family, so the row and its caption resolve the same branch. */
export type CreativeAudioFamily = 'music' | 'voice' | 'sfx' | 'audio';

const AUDIO_CAPTION_KEYS: Record<CreativeAudioFamily, string> = {
  music: 'agents.creative.audio.music',
  voice: 'agents.creative.audio.voice',
  sfx: 'agents.creative.audio.sfx',
  audio: 'agents.creative.audio.audio',
};

/** The audio family of a turn ("音乐" / "配音" / "音效" / "音频"). */
export function creativeAudioFamily(
  modeOrModality: string | undefined | null,
  operationType?: string | undefined | null,
): CreativeAudioFamily {
  switch (resolveCreativeMode(modeOrModality, operationType)) {
    case 'music':
      return 'music';
    case 'voice':
      return 'voice';
    case 'sfx':
      return 'sfx';
    default:
      return 'audio';
  }
}

/** Caption of one audio result row ("音乐" / "配音" / "音效"). */
export function creativeAudioCaption(
  modeOrModality: string | undefined | null,
  operationType?: string | undefined | null,
): string {
  return translateCreativeText(
    AUDIO_CAPTION_KEYS[creativeAudioFamily(modeOrModality, operationType)],
  );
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
  if (sameDay) return translateCreativeText('agents.creative.time.today', { time: clock });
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
