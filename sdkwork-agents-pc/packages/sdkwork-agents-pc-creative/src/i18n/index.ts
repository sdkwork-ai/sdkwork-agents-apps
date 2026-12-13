import {
  translateAgentsPcText,
  type AgentsPcI18nLocale,
  type AgentsPcMessageTable,
} from '@sdkwork/agents-pc-commons';

import { agentsPcCreativeHistoryEnUs } from './en-US/agents/creative/history';
import { agentsPcCreativeMediaEnUs } from './en-US/agents/creative/media';
import { agentsPcCreativeMessageEnUs } from './en-US/agents/creative/message';
import { agentsPcCreativePresentationEnUs } from './en-US/agents/creative/presentation';
import { agentsPcCreativeServiceEnUs } from './en-US/agents/creative/service';
import { agentsPcCreativeSidebarEnUs } from './en-US/agents/creative/sidebar';
import { agentsPcCreativeViewEnUs } from './en-US/agents/creative/view';
import { agentsPcCreativeHistoryZhCn } from './zh-CN/agents/creative/history';
import { agentsPcCreativeMediaZhCn } from './zh-CN/agents/creative/media';
import { agentsPcCreativeMessageZhCn } from './zh-CN/agents/creative/message';
import { agentsPcCreativePresentationZhCn } from './zh-CN/agents/creative/presentation';
import { agentsPcCreativeServiceZhCn } from './zh-CN/agents/creative/service';
import { agentsPcCreativeSidebarZhCn } from './zh-CN/agents/creative/sidebar';
import { agentsPcCreativeViewZhCn } from './zh-CN/agents/creative/view';

/**
 * Every `agents.creative.*` fragment of the generate/creative page.
 *
 * The page resolves its language from the host projection
 * (`document.documentElement.lang`), exactly like the reusable creative
 * composer in `@sdkwork/agents-pc-commons`, so the page and its composer can
 * never disagree about the active language.
 */
export const AGENTS_PC_CREATIVE_MESSAGES: Readonly<
  Record<AgentsPcI18nLocale, AgentsPcMessageTable>
> = {
  "zh-CN": {
    ...agentsPcCreativeViewZhCn,
    ...agentsPcCreativeMessageZhCn,
    ...agentsPcCreativeSidebarZhCn,
    ...agentsPcCreativeHistoryZhCn,
    ...agentsPcCreativeMediaZhCn,
    ...agentsPcCreativePresentationZhCn,
    ...agentsPcCreativeServiceZhCn,
  },
  "en-US": {
    ...agentsPcCreativeViewEnUs,
    ...agentsPcCreativeMessageEnUs,
    ...agentsPcCreativeSidebarEnUs,
    ...agentsPcCreativeHistoryEnUs,
    ...agentsPcCreativeMediaEnUs,
    ...agentsPcCreativePresentationEnUs,
    ...agentsPcCreativeServiceEnUs,
  },
};

/** Placeholder titles a freshly created session may carry, in every authored locale. */
const CREATIVE_PLACEHOLDER_SESSION_TITLES: ReadonlySet<string> = new Set<string>([
  agentsPcCreativeViewZhCn["agents.creative.view.defaultSessionTitle"],
  agentsPcCreativeViewZhCn["agents.creative.view.newConversationTitle"],
  agentsPcCreativeViewEnUs["agents.creative.view.defaultSessionTitle"],
  agentsPcCreativeViewEnUs["agents.creative.view.newConversationTitle"],
]);

/** Resolves one creative-page key for the host-projected locale. */
export function translateCreativeText(
  key: string,
  params?: Readonly<Record<string, string | number>>,
): string {
  return translateAgentsPcText(AGENTS_PC_CREATIVE_MESSAGES, key, params);
}

/**
 * Whether a session still carries its auto-generated placeholder title.
 *
 * Titles are persisted, so a session created before a language switch keeps
 * the placeholder of the language it was created in; the check therefore
 * covers every authored locale instead of only the active one.
 */
export function isCreativePlaceholderSessionTitle(sessionTitle: string): boolean {
  return CREATIVE_PLACEHOLDER_SESSION_TITLES.has(sessionTitle.trim());
}
