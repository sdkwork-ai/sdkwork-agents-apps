import {
  translateAgentsPcText,
  type AgentsPcI18nLocale,
  type AgentsPcMessageTable,
} from '@sdkwork/agents-pc-commons';

import { agentsPcMembershipEnUs } from './en-US/agents/membership/catalog';
import { agentsPcMembershipZhCn } from './zh-CN/agents/membership/catalog';

/**
 * Every `agents.membership.*` message of the token-plan page and its modals.
 *
 * A host can mount this package without registering an i18next namespace, so the
 * package carries its own table and resolves the language from the projection
 * (`document.documentElement.lang`) instead of assuming a host catalog.
 */
export const AGENTS_PC_MEMBERSHIP_MESSAGES: Readonly<
  Record<AgentsPcI18nLocale, AgentsPcMessageTable>
> = {
  'zh-CN': agentsPcMembershipZhCn,
  'en-US': agentsPcMembershipEnUs,
};

/** Every authored membership-page message key. */
export type AgentsPcMembershipMessageKey = keyof typeof agentsPcMembershipZhCn;

/** Resolves one membership key for the host-projected locale. */
export function translateMembershipText(
  key: AgentsPcMembershipMessageKey,
  params?: Readonly<Record<string, string | number>>,
): string {
  return translateAgentsPcText(AGENTS_PC_MEMBERSHIP_MESSAGES, key, params);
}

/**
 * Resolves a copy key asked for by the shared subscription catalog.
 *
 * `SdkworkSubscriptionCatalogPage` asks its host for copy through one
 * `translate(key, defaultValue)` lookup whose defaults are authored in Chinese.
 * The package therefore keeps an `agents.membership.catalog.*` row for every
 * shared key it renders and always returns the host locale, falling back to the
 * caller's default (and then the key) only when the shared surface grows a key
 * this catalog does not know yet.
 */
export function translateMembershipCatalogText(key: string, defaultValue?: string): string {
  const localKey = `agents.membership.catalog.${key}`;
  const translated = translateAgentsPcText(AGENTS_PC_MEMBERSHIP_MESSAGES, localKey);
  return translated === localKey ? (defaultValue ?? key) : translated;
}
