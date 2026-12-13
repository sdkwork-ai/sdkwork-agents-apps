/**
 * Package-local i18n boundary for the assets feature package.
 *
 * The application root owns locale selection and projects the active language
 * onto `<html lang>`; `translateAgentsPcText` resolves that projection, so every
 * screen of this package reads one language source instead of parsing
 * `navigator.language`. Authored copy lives in the per-screen fragments under
 * `zh-CN/agents/assets/**` and `en-US/agents/assets/**`; this file only
 * assembles them into one key table and exposes the package translator.
 */
import { translateAgentsPcText } from '@sdkwork/agents-pc-commons';
import { getAgentsPcI18nLocale } from '@sdkwork/agents-pc-commons';
import type { AgentsPcI18nLocale } from '@sdkwork/agents-pc-commons';

import { agentsPcAssetsDetailEnUs } from './en-US/agents/assets/detail';
import { agentsPcAssetsEditorEnUs } from './en-US/agents/assets/editor';
import { agentsPcAssetsLibraryEnUs } from './en-US/agents/assets/library';
import { agentsPcAssetsListEnUs } from './en-US/agents/assets/list';
import { agentsPcAssetsVoiceEnUs } from './en-US/agents/assets/voice';
import { agentsPcAssetsDetailZhCn } from './zh-CN/agents/assets/detail';
import { agentsPcAssetsEditorZhCn } from './zh-CN/agents/assets/editor';
import { agentsPcAssetsLibraryZhCn } from './zh-CN/agents/assets/library';
import { agentsPcAssetsListZhCn } from './zh-CN/agents/assets/list';
import { agentsPcAssetsVoiceZhCn } from './zh-CN/agents/assets/voice';

const zhCnMessages = {
  ...agentsPcAssetsListZhCn,
  ...agentsPcAssetsLibraryZhCn,
  ...agentsPcAssetsEditorZhCn,
  ...agentsPcAssetsVoiceZhCn,
  ...agentsPcAssetsDetailZhCn,
} as const;

const enUsMessages = {
  ...agentsPcAssetsListEnUs,
  ...agentsPcAssetsLibraryEnUs,
  ...agentsPcAssetsEditorEnUs,
  ...agentsPcAssetsVoiceEnUs,
  ...agentsPcAssetsDetailEnUs,
} as const satisfies Record<keyof typeof zhCnMessages, string>;

export type AgentsPcAssetsMessageKey = keyof typeof zhCnMessages;

const assetsMessages: Record<AgentsPcI18nLocale, Record<string, string>> = {
  'zh-CN': zhCnMessages,
  'en-US': enUsMessages,
};

/**
 * Translates assets copy from the locale projected onto `<html lang>` by the
 * application root, falling back to zh-CN and then the key itself.
 */
export function t(
  key: AgentsPcAssetsMessageKey,
  params?: Readonly<Record<string, string | number>>,
): string {
  return translateAgentsPcText(assetsMessages, key, params);
}

/** @returns the locale the host currently projects for this client. */
export function getAssetsLocale(): AgentsPcI18nLocale {
  return getAgentsPcI18nLocale();
}

/**
 * Formats a number with the projected locale so counts and durations follow the
 * active language instead of the browser default.
 */
export function formatAssetsNumber(
  value: number,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(getAssetsLocale(), options).format(value);
}

const assetTypeKeys = {
  character: 'agents.assets.type.character',
  prop: 'agents.assets.type.prop',
  scene: 'agents.assets.type.scene',
} as const satisfies Record<string, AgentsPcAssetsMessageKey>;

/**
 * @param assetType - authored library type.
 * @returns the localized entity noun for that library.
 */
export function tAssetsType(assetType: string): string {
  const key = assetTypeKeys[assetType as keyof typeof assetTypeKeys];
  return key === undefined ? assetType : t(key);
}

const speakerStatusKeys = {
  training: 'agents.assets.voice.status.training',
  ready: 'agents.assets.voice.status.ready',
  failed: 'agents.assets.voice.status.failed',
  disabled: 'agents.assets.voice.status.disabled',
} as const satisfies Record<string, AgentsPcAssetsMessageKey>;

/**
 * @param status - voice profile status.
 * @returns the localized speaker status, or the raw status when unknown.
 */
export function tSpeakerStatus(status: string): string {
  const key = speakerStatusKeys[status as keyof typeof speakerStatusKeys];
  return key === undefined ? status : t(key);
}
