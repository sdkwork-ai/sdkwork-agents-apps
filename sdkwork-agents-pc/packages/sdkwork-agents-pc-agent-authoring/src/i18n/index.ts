/**
 * Copy catalog of the shared agent authoring surface.
 *
 * The creation flow, its basic-information dialog, the package upload step and
 * the category taxonomy are mounted by the app console and by the admin surface,
 * so their copy lives here instead of being frozen into either host. Keys are
 * namespaced `agents.authoring.*`.
 *
 * The active language is the one the application root projects onto
 * `<html lang>`; {@link translateAgentsPcText} resolves it per call, which keeps
 * nothing frozen at module load — the taxonomy categories are accessors for the
 * same reason.
 */

import type { AgentsPcI18nLocale, AgentsPcMessageTable } from '@sdkwork/agents-pc-commons/locale';
import { translateAgentsPcText } from '@sdkwork/agents-pc-commons/locale';

import { agentsPcAuthoringBasicInfoEnUs } from './en-US/agents/authoring/basicInfo';
import { agentsPcAuthoringCreationEnUs } from './en-US/agents/authoring/creation';
import { agentsPcAuthoringPackageUploadEnUs } from './en-US/agents/authoring/packageUpload';
import { agentsPcAuthoringTaxonomyEnUs } from './en-US/agents/authoring/taxonomy';
import { agentsPcAuthoringBasicInfoZhCn } from './zh-CN/agents/authoring/basicInfo';
import { agentsPcAuthoringCreationZhCn } from './zh-CN/agents/authoring/creation';
import { agentsPcAuthoringPackageUploadZhCn } from './zh-CN/agents/authoring/packageUpload';
import { agentsPcAuthoringTaxonomyZhCn } from './zh-CN/agents/authoring/taxonomy';

const agentsPcAuthoringZhCn = {
  ...agentsPcAuthoringTaxonomyZhCn,
  ...agentsPcAuthoringCreationZhCn,
  ...agentsPcAuthoringBasicInfoZhCn,
  ...agentsPcAuthoringPackageUploadZhCn,
};

const agentsPcAuthoringEnUs = {
  ...agentsPcAuthoringTaxonomyEnUs,
  ...agentsPcAuthoringCreationEnUs,
  ...agentsPcAuthoringBasicInfoEnUs,
  ...agentsPcAuthoringPackageUploadEnUs,
};

export type AgentsPcAuthoringMessageKey =
  | keyof typeof agentsPcAuthoringZhCn
  | keyof typeof agentsPcAuthoringEnUs;

export const AGENTS_PC_AUTHORING_MESSAGES: Record<AgentsPcI18nLocale, AgentsPcMessageTable> = {
  "zh-CN": agentsPcAuthoringZhCn,
  "en-US": agentsPcAuthoringEnUs,
};

/**
 * Resolves one catalog key for the language the host projects.
 *
 * `params` substitutes `{{name}}` placeholders; the `zh-CN` table is the
 * fallback for a locale that misses a key, and the key itself falls through last
 * so a missing entry is visible instead of blank.
 */
export function t(
  key: AgentsPcAuthoringMessageKey | (string & {}),
  params?: Readonly<Record<string, string | number>>,
): string {
  return translateAgentsPcText(AGENTS_PC_AUTHORING_MESSAGES, key, params);
}
