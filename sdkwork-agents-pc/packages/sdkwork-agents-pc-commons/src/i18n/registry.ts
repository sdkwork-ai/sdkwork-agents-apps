import {
  translateAgentsPcText,
  type AgentsPcI18nLocale,
  type AgentsPcMessageTable,
} from "./runtime";
import { agentsPcCreativeEnUs } from "./en-US/agents/creative/composer";
import { agentsPcCreativeModelCatalogEnUs } from "./en-US/agents/creative/modelCatalog";
import { agentsPcCreativeZhCn } from "./zh-CN/agents/creative/composer";
import { agentsPcCreativeModelCatalogZhCn } from "./zh-CN/agents/creative/modelCatalog";

/**
 * Copy tables of the reusable creative composer and the model catalog.
 *
 * These stay independent from `src/i18n/index.ts` (the workbench React catalogs):
 * the composer and the catalog are consumed by several surfaces, and a host that
 * owns its own i18n provider must not have to register the workbench namespaces
 * to get bilingual copy. Language resolution reuses the host projection
 * (`document.documentElement.lang`), so it can never disagree with the page.
 */
export const AGENTS_PC_CREATIVE_MESSAGES: Readonly<
  Record<AgentsPcI18nLocale, AgentsPcMessageTable>
> = {
  "zh-CN": agentsPcCreativeZhCn,
  "en-US": agentsPcCreativeEnUs,
};

export const AGENTS_PC_CREATIVE_MODEL_CATALOG_MESSAGES: Readonly<
  Record<AgentsPcI18nLocale, AgentsPcMessageTable>
> = {
  "zh-CN": agentsPcCreativeModelCatalogZhCn,
  "en-US": agentsPcCreativeModelCatalogEnUs,
};

/** Resolves one `agents.creative.*` composer key for the host-projected locale. */
export function translateAgentsPcCreativeText(
  key: string,
  params?: Readonly<Record<string, string | number>>,
): string {
  return translateAgentsPcText(AGENTS_PC_CREATIVE_MESSAGES, key, params);
}

/** Composer creation-family label keys, matching the shared taxonomy ids. */
const CREATION_TYPE_LABEL_KEYS: Record<string, string> = {
  image: "agents.creative.type.image",
  video: "agents.creative.type.video",
  music: "agents.creative.type.music",
  voice: "agents.creative.type.voice",
  sfx: "agents.creative.type.sfx",
  digital_human: "agents.creative.type.digital_human",
  action: "agents.creative.type.action",
  agent: "agents.creative.type.agent",
};

/**
 * Localized creation-family label with the shared taxonomy label as fallback.
 *
 * The taxonomy lives in `@sdkwork/agents-pc-core` and is shared by surfaces this
 * package does not own, so its Chinese label is only a fallback here.
 */
export function creativeCreationTypeLabel(id: string, fallback: string): string {
  const key = CREATION_TYPE_LABEL_KEYS[id];
  return key ? translateAgentsPcCreativeText(key) : fallback;
}

/**
 * Resolves one `agents.creative.model.*` key for the host-projected locale.
 *
 * `fallback` returns a brand name that intentionally stays untranslated when the
 * key is missing in every locale.
 */
export function translateCreativeModelCatalogText(
  key: string,
  params?: Readonly<Record<string, string | number>>,
  fallback?: string,
): string {
  const text = translateAgentsPcText(AGENTS_PC_CREATIVE_MODEL_CATALOG_MESSAGES, key, params);
  return text === key && fallback !== undefined ? fallback : text;
}
