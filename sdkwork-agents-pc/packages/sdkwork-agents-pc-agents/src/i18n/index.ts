/**
 * Copy catalog of the Agents app surface.
 *
 * The workbench catalogs registered through `@sdkwork/agents-pc-commons/i18n`
 * cover the shared shell; the agent catalog, the editor and its pickers author
 * their own copy here so a host that mounts only this package still renders
 * `zh-CN`/`en-US` words. Keys are namespaced `agents.catalog.*` (discovery) and
 * `agents.editor.*` (authoring dialogs).
 *
 * The active language is the one the application root projects onto
 * `<html lang>` (`SdkworkI18nProvider` with `syncDocumentLanguage`); lookups
 * resolve it per call through {@link translateAgentsPcText}, so nothing freezes
 * the language at module load.
 */

import type { AgentsPcI18nLocale, AgentsPcMessageTable } from '@sdkwork/agents-pc-commons';
import { translateAgentsPcText } from '@sdkwork/agents-pc-commons';

import { agentsPcCatalogHomeEnUs } from './en-US/agents/catalog/home';
import { agentsPcCatalogMarketEnUs } from './en-US/agents/catalog/market';
import { agentsPcCatalogViewEnUs } from './en-US/agents/catalog/view';
import { agentsPcEditorBasicInfoEnUs } from './en-US/agents/editor/basicInfo';
import { agentsPcEditorCreateEnUs } from './en-US/agents/editor/create';
import { agentsPcEditorDefaultsEnUs } from './en-US/agents/editor/defaults';
import { agentsPcEditorEmojiEnUs } from './en-US/agents/editor/emoji';
import { agentsPcEditorKnowledgeEnUs } from './en-US/agents/editor/knowledge';
import { agentsPcEditorSkillsEnUs } from './en-US/agents/editor/skills';
import { agentsPcEditorToolsEnUs } from './en-US/agents/editor/tools';
import { agentsPcEditorVoiceEnUs } from './en-US/agents/editor/voice';
import { agentsPcCatalogHomeZhCn } from './zh-CN/agents/catalog/home';
import { agentsPcCatalogMarketZhCn } from './zh-CN/agents/catalog/market';
import { agentsPcCatalogViewZhCn } from './zh-CN/agents/catalog/view';
import { agentsPcEditorBasicInfoZhCn } from './zh-CN/agents/editor/basicInfo';
import { agentsPcEditorCreateZhCn } from './zh-CN/agents/editor/create';
import { agentsPcEditorDefaultsZhCn } from './zh-CN/agents/editor/defaults';
import { agentsPcEditorEmojiZhCn } from './zh-CN/agents/editor/emoji';
import { agentsPcEditorKnowledgeZhCn } from './zh-CN/agents/editor/knowledge';
import { agentsPcEditorSkillsZhCn } from './zh-CN/agents/editor/skills';
import { agentsPcEditorToolsZhCn } from './zh-CN/agents/editor/tools';
import { agentsPcEditorVoiceZhCn } from './zh-CN/agents/editor/voice';

const agentsPcAgentsZhCn = {
  ...agentsPcCatalogMarketZhCn,
  ...agentsPcCatalogHomeZhCn,
  ...agentsPcCatalogViewZhCn,
  ...agentsPcEditorCreateZhCn,
  ...agentsPcEditorBasicInfoZhCn,
  ...agentsPcEditorKnowledgeZhCn,
  ...agentsPcEditorSkillsZhCn,
  ...agentsPcEditorToolsZhCn,
  ...agentsPcEditorVoiceZhCn,
  ...agentsPcEditorEmojiZhCn,
  ...agentsPcEditorDefaultsZhCn,
};

const agentsPcAgentsEnUs = {
  ...agentsPcCatalogMarketEnUs,
  ...agentsPcCatalogHomeEnUs,
  ...agentsPcCatalogViewEnUs,
  ...agentsPcEditorCreateEnUs,
  ...agentsPcEditorBasicInfoEnUs,
  ...agentsPcEditorKnowledgeEnUs,
  ...agentsPcEditorSkillsEnUs,
  ...agentsPcEditorToolsEnUs,
  ...agentsPcEditorVoiceEnUs,
  ...agentsPcEditorEmojiEnUs,
  ...agentsPcEditorDefaultsEnUs,
};

export type AgentsPcAgentsMessageKey =
  | keyof typeof agentsPcAgentsZhCn
  | keyof typeof agentsPcAgentsEnUs;

export const AGENTS_PC_AGENTS_MESSAGES: Record<AgentsPcI18nLocale, AgentsPcMessageTable> = {
  "zh-CN": agentsPcAgentsZhCn,
  "en-US": agentsPcAgentsEnUs,
};

/**
 * Resolves one catalog key for the language the host projects.
 *
 * `params` substitutes `{{name}}` placeholders; the `zh-CN` table is the
 * fallback for a locale that misses a key, and the key itself falls through
 * last so a missing entry is visible instead of blank.
 */
export function t(
  key: AgentsPcAgentsMessageKey | (string & {}),
  params?: Readonly<Record<string, string | number>>,
): string {
  return translateAgentsPcText(AGENTS_PC_AGENTS_MESSAGES, key, params);
}
