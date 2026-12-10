import { agentsExpertDiscoverEnUs } from "./en-US/agents/expert/discover";
import { agentsExpertDiscoverZhCn } from "./zh-CN/agents/expert/discover";
import type { ExpertCard, ExpertDetail } from "../types";

export type AgentsExpertLocale = "zh-CN" | "en-US";

export type AgentsExpertMessageKey =
  | keyof typeof agentsExpertDiscoverZhCn
  | keyof typeof agentsExpertDiscoverEnUs;

export type AgentsExpertMessages = Record<string, string>;

export const AGENTS_EXPERT_MESSAGES: Record<AgentsExpertLocale, AgentsExpertMessages> = {
  "zh-CN": agentsExpertDiscoverZhCn,
  "en-US": agentsExpertDiscoverEnUs,
};

export const DEFAULT_AGENTS_EXPERT_LOCALE: AgentsExpertLocale = "zh-CN";

let activeLocale: AgentsExpertLocale = DEFAULT_AGENTS_EXPERT_LOCALE;

export function configureAgentsExpertLocale(locale: AgentsExpertLocale): void {
  activeLocale = locale;
}

export function getAgentsExpertLocale(): AgentsExpertLocale {
  return activeLocale;
}

export function normalizeAgentsExpertLocale(
  tag: string | null | undefined,
): AgentsExpertLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

export function translateAgentsExpertText(
  key: AgentsExpertMessageKey | string,
  params?: Record<string, string | number>,
  locale: AgentsExpertLocale = activeLocale,
): string {
  const template =
    AGENTS_EXPERT_MESSAGES[locale]?.[key] ??
    AGENTS_EXPERT_MESSAGES[DEFAULT_AGENTS_EXPERT_LOCALE][key] ??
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
export function resolveAgentsExpertLabel(
  record: Pick<ExpertCard, "name" | "nameEn">,
  locale: AgentsExpertLocale = activeLocale,
): string {
  return locale === "en-US" ? record.nameEn || record.name : record.name || record.nameEn;
}

/** Localized expert/description with a deterministic fallback. */
export function resolveAgentsExpertDescription(
  record: Pick<ExpertDetail, "description" | "descriptionEn">,
  locale: AgentsExpertLocale = activeLocale,
): string {
  if (locale === "en-US") {
    return record.descriptionEn || record.description;
  }
  return record.description || record.descriptionEn;
}
