import { agentsPcExpertDiscoverEnUs } from "./en-US/agents/expert/discover";
import { agentsPcExpertDiscoverZhCn } from "./zh-CN/agents/expert/discover";
import type { ExpertCard, ExpertDetail } from "../types";

export type AgentsPcExpertLocale = "zh-CN" | "en-US";

export type AgentsPcExpertMessageKey =
  | keyof typeof agentsPcExpertDiscoverZhCn
  | keyof typeof agentsPcExpertDiscoverEnUs;

export type AgentsPcExpertMessages = Record<string, string>;

export const AGENTS_PC_EXPERT_MESSAGES: Record<AgentsPcExpertLocale, AgentsPcExpertMessages> = {
  "zh-CN": agentsPcExpertDiscoverZhCn,
  "en-US": agentsPcExpertDiscoverEnUs,
};

export const DEFAULT_AGENTS_PC_EXPERT_LOCALE: AgentsPcExpertLocale = "zh-CN";

let activeLocale: AgentsPcExpertLocale = DEFAULT_AGENTS_PC_EXPERT_LOCALE;

export function configureAgentsPcExpertLocale(locale: AgentsPcExpertLocale): void {
  activeLocale = locale;
}

export function getAgentsPcExpertLocale(): AgentsPcExpertLocale {
  return activeLocale;
}

export function normalizeAgentsPcExpertLocale(
  tag: string | null | undefined,
): AgentsPcExpertLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

export function translateAgentsPcExpertText(
  key: AgentsPcExpertMessageKey | string,
  params?: Record<string, string | number>,
  locale: AgentsPcExpertLocale = activeLocale,
): string {
  const template =
    AGENTS_PC_EXPERT_MESSAGES[locale]?.[key] ??
    AGENTS_PC_EXPERT_MESSAGES[DEFAULT_AGENTS_PC_EXPERT_LOCALE][key] ??
    key;
  if (!params) {
    return template;
  }
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
    template,
  );
}

/** Localized expert/division label with a deterministic fallback. */
export function resolveAgentsPcExpertLabel(
  record: Pick<ExpertCard, "name" | "nameEn">,
  locale: AgentsPcExpertLocale = activeLocale,
): string {
  return locale === "en-US" ? record.nameEn || record.name : record.name || record.nameEn;
}

/** Localized expert description with a deterministic fallback. */
export function resolveAgentsPcExpertDescription(
  record: Pick<ExpertDetail, "description" | "descriptionEn">,
  locale: AgentsPcExpertLocale = activeLocale,
): string {
  if (locale === "en-US") {
    return record.descriptionEn || record.description;
  }
  return record.description || record.descriptionEn;
}
