import {
  Accessibility,
  AudioLines,
  Image as ImageIcon,
  Music,
  PlaySquare,
  Smile,
  Wand2,
  Waves,
} from "lucide-react";
import type { ComponentType } from "react";

import { translateAgentsPcCoreText } from "../i18n";

/**
 * The single creation-type taxonomy shared by the inspiration feature cards,
 * the unified creative input box and the creative page dispatcher.
 *
 * One list, one place: the cards and the input box used to carry two separate
 * enums with different members, so a capability could be selectable from one
 * surface and impossible to reach from the other — and sound effects had no
 * entry anywhere. Add a capability here once and every surface picks it up.
 */
export type CreativeCreationTypeId =
  | "agent"
  | "image"
  | "video"
  | "music"
  | "voice"
  | "digital_human"
  | "action"
  | "sfx";

/** Creation types that map onto a generations app API command. */
export type CreativeGenerationMode = Exclude<CreativeCreationTypeId, "agent">;

export interface CreativeCreationTypeDefinition {
  id: CreativeCreationTypeId;
  label: string;
  icon: ComponentType<{ size?: number | string; className?: string }>;
  /** Inspiration-card presentation: emoji badge plus a flat brand fill. */
  card: {
    emoji: string;
    description: string;
    background: string;
    tag?: string;
  };
}

/** Display label of a creation type, resolved for the host-projected locale. */
function creationTypeLabel(id: CreativeCreationTypeId): string {
  return translateAgentsPcCoreText(`agents.core.creationType.${id}.label`);
}

/** Inspiration-card description of a creation type, resolved lazily. */
function creationTypeCardDescription(id: CreativeCreationTypeId): string {
  return translateAgentsPcCoreText(`agents.core.creationType.${id}.description`);
}

export const CREATIVE_CREATION_TYPES: readonly CreativeCreationTypeDefinition[] = [
  {
    id: "image",
    get label() {
      return creationTypeLabel("image");
    },
    icon: ImageIcon,
    card: {
      emoji: "🖼️",
      get description() {
        return creationTypeCardDescription("image");
      },
      background: "bg-[#165DFF]",
      tag: "New",
    },
  },
  {
    id: "video",
    get label() {
      return creationTypeLabel("video");
    },
    icon: PlaySquare,
    card: {
      emoji: "🎬",
      description: "Seedance 2.0",
      background: "bg-violet-500",
    },
  },
  {
    id: "music",
    get label() {
      return creationTypeLabel("music");
    },
    icon: Music,
    card: {
      emoji: "🎵",
      get description() {
        return creationTypeCardDescription("music");
      },
      background: "bg-pink-500",
    },
  },
  {
    id: "voice",
    get label() {
      return creationTypeLabel("voice");
    },
    icon: AudioLines,
    card: {
      emoji: "🎙️",
      get description() {
        return creationTypeCardDescription("voice");
      },
      background: "bg-[#165DFF]",
    },
  },
  {
    id: "sfx",
    get label() {
      return creationTypeLabel("sfx");
    },
    icon: Waves,
    card: {
      emoji: "🔊",
      get description() {
        return creationTypeCardDescription("sfx");
      },
      background: "bg-amber-500",
    },
  },
  {
    id: "digital_human",
    get label() {
      return creationTypeLabel("digital_human");
    },
    icon: Smile,
    card: {
      emoji: "🙂",
      get description() {
        return creationTypeCardDescription("digital_human");
      },
      background: "bg-emerald-500",
    },
  },
  {
    id: "action",
    get label() {
      return creationTypeLabel("action");
    },
    icon: Accessibility,
    card: {
      emoji: "🤸",
      get description() {
        return creationTypeCardDescription("action");
      },
      background: "bg-violet-500",
    },
  },
  {
    id: "agent",
    get label() {
      return creationTypeLabel("agent");
    },
    icon: Wand2,
    card: {
      emoji: "🤖",
      get description() {
        return creationTypeCardDescription("agent");
      },
      background: "bg-emerald-500",
    },
  },
];

/**
 * Modality carried over the wire. `sound_effects` is the generations app API's
 * own path segment for the sound-effect command (`/generations/sound_effects`),
 * not the `sfx` label the UI uses.
 */
export type CreativeGenerationModality =
  | "image"
  | "video"
  | "music"
  | "voice"
  | "sound_effects"
  | "digital_human"
  | "action";

/**
 * Every operation the generations app API exposes. The generated app SDK has a
 * typed method for all of them except `avatar` and `motion_mimicry`, which are
 * registered by the router and declared in the app OpenAPI contract but are not
 * yet part of the checked-in generated client.
 */
export type CreativeGenerationOperationType =
  | "text_to_image"
  | "image_edit"
  | "text_to_video"
  | "image_to_video"
  | "video_extend"
  | "text_to_music"
  | "lyrics_to_music"
  | "sound_effects"
  | "speech"
  | "transcription"
  | "translation"
  | "avatar"
  | "motion_mimicry";

export interface CreativeGenerationDispatch {
  modality: CreativeGenerationModality;
  operationType: CreativeGenerationOperationType;
}

/**
 * The operation a modality runs when the caller does not name one. This is the
 * only place that pairing is written down; the command layer reuses it so a
 * bare modality can never fall back to `text_to_image` the way the previous
 * `mode === "video" ? ... : "image"` collapse did.
 */
export const CREATIVE_DEFAULT_OPERATION_BY_MODALITY: Readonly<
  Record<CreativeGenerationModality, CreativeGenerationOperationType>
> = Object.freeze({
  image: "text_to_image",
  video: "text_to_video",
  music: "text_to_music",
  voice: "speech",
  sound_effects: "sound_effects",
  digital_human: "avatar",
  action: "motion_mimicry",
});

function dispatchFor(modality: CreativeGenerationModality): CreativeGenerationDispatch {
  return { modality, operationType: CREATIVE_DEFAULT_OPERATION_BY_MODALITY[modality] };
}

const CREATIVE_GENERATION_DISPATCH: Record<CreativeGenerationMode, CreativeGenerationDispatch> = {
  image: dispatchFor("image"),
  video: dispatchFor("video"),
  music: dispatchFor("music"),
  voice: dispatchFor("voice"),
  sfx: dispatchFor("sound_effects"),
  digital_human: dispatchFor("digital_human"),
  action: dispatchFor("action"),
};

const CREATIVE_GENERATION_MODES = new Set<string>(
  Object.keys(CREATIVE_GENERATION_DISPATCH),
);

export function isCreativeCreationTypeId(value: string | undefined | null): value is CreativeCreationTypeId {
  return CREATIVE_CREATION_TYPES.some((type) => type.id === value);
}

export function isCreativeGenerationMode(value: string | undefined | null): value is CreativeGenerationMode {
  return typeof value === "string" && CREATIVE_GENERATION_MODES.has(value);
}

/** Resolve a definition for display; unknown ids fall back to the first entry. */
export function resolveCreativeCreationType(
  id: string | undefined | null,
): CreativeCreationTypeDefinition {
  return CREATIVE_CREATION_TYPES.find((type) => type.id === id) ?? CREATIVE_CREATION_TYPES[0];
}

/**
 * Resolve the generations command for a creation mode.
 *
 * Returns `null` for a non-generation mode (`agent`) or an unknown id, so the
 * caller can keep agent prompts out of the generation pipeline instead of
 * silently downgrading them. `hasReferenceImages` upgrades the image and video
 * defaults to their reference-driven siblings rather than collapsing either
 * one onto text-to-image.
 */
export function resolveCreativeGenerationDispatch(
  mode: string | undefined | null,
  options: { hasReferenceImages?: boolean } = {},
): CreativeGenerationDispatch | null {
  if (!isCreativeGenerationMode(mode)) {
    return null;
  }
  const dispatch = CREATIVE_GENERATION_DISPATCH[mode];
  if (!options.hasReferenceImages) {
    return dispatch;
  }
  if (dispatch.modality === "image") {
    return { modality: "image", operationType: "image_edit" };
  }
  if (dispatch.modality === "video") {
    return { modality: "video", operationType: "image_to_video" };
  }
  return dispatch;
}
