import {
  translateAgentsPcText,
  type AgentsPcI18nLocale,
  type AgentsPcMessageTable,
} from '@sdkwork/agents-pc-commons';

import { agentsPcInspirationEnUs } from './en-US/agents/inspiration/discover';
import { agentsPcInspirationZhCn } from './zh-CN/agents/inspiration/discover';

/**
 * Every `agents.inspiration.*` message of the inspiration page.
 *
 * The page resolves its language from the host projection
 * (`document.documentElement.lang`), exactly like the other reusable PC
 * packages, so the page and its cards can never disagree about the active
 * language.
 */
export const AGENTS_PC_INSPIRATION_MESSAGES: Readonly<
  Record<AgentsPcI18nLocale, AgentsPcMessageTable>
> = {
  'zh-CN': agentsPcInspirationZhCn,
  'en-US': agentsPcInspirationEnUs,
};

/** Every authored inspiration-page message key. */
export type AgentsPcInspirationMessageKey = keyof typeof agentsPcInspirationZhCn;

/** Resolves one inspiration-page key for the host-projected locale. */
export function translateInspirationText(
  key: AgentsPcInspirationMessageKey,
  params?: Readonly<Record<string, string | number>>,
): string {
  return translateAgentsPcText(AGENTS_PC_INSPIRATION_MESSAGES, key, params);
}

const CREATION_TYPE_LABEL_KEYS: Readonly<Record<string, AgentsPcInspirationMessageKey>> = {
  image: 'agents.inspiration.type.image',
  video: 'agents.inspiration.type.video',
  music: 'agents.inspiration.type.music',
  voice: 'agents.inspiration.type.voice',
  sfx: 'agents.inspiration.type.sfx',
  digital_human: 'agents.inspiration.type.digitalHuman',
  action: 'agents.inspiration.type.action',
  agent: 'agents.inspiration.type.agent',
};

const CREATION_TYPE_DESCRIPTION_KEYS: Readonly<Record<string, AgentsPcInspirationMessageKey>> = {
  image: 'agents.inspiration.type.imageDescription',
  video: 'agents.inspiration.type.videoDescription',
  music: 'agents.inspiration.type.musicDescription',
  voice: 'agents.inspiration.type.voiceDescription',
  sfx: 'agents.inspiration.type.sfxDescription',
  digital_human: 'agents.inspiration.type.digitalHumanDescription',
  action: 'agents.inspiration.type.actionDescription',
  agent: 'agents.inspiration.type.agentDescription',
};

/**
 * Localized label of one creation type, or `null` for an unknown id.
 *
 * The shared creation-type taxonomy stores its labels in Chinese, so the
 * inspiration page maps the stable ids onto its own catalog instead of
 * displaying the taxonomy label verbatim.
 */
export function inspirationCreationTypeLabel(id: string): string | null {
  const key = CREATION_TYPE_LABEL_KEYS[id];
  return key ? translateInspirationText(key) : null;
}

/** Localized description of one creation type, or `null` for an unknown id. */
export function inspirationCreationTypeDescription(id: string): string | null {
  const key = CREATION_TYPE_DESCRIPTION_KEYS[id];
  return key ? translateInspirationText(key) : null;
}
