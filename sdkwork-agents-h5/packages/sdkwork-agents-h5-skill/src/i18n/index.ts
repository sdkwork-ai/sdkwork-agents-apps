import { agentsSkillDiscoverEnUs } from "./en-US/agents/skill/discover";
import { agentsSkillDiscoverZhCn } from "./zh-CN/agents/skill/discover";

export type AgentsSkillLocale = "zh-CN" | "en-US";

export type AgentsSkillMessageKey =
  | keyof typeof agentsSkillDiscoverZhCn
  | keyof typeof agentsSkillDiscoverEnUs;

export type AgentsSkillMessages = Record<string, string>;

export const AGENTS_SKILL_MESSAGES: Record<AgentsSkillLocale, AgentsSkillMessages> = {
  "zh-CN": agentsSkillDiscoverZhCn,
  "en-US": agentsSkillDiscoverEnUs,
};

export const DEFAULT_AGENTS_SKILL_LOCALE: AgentsSkillLocale = "zh-CN";

let activeLocale: AgentsSkillLocale = DEFAULT_AGENTS_SKILL_LOCALE;

export function configureAgentsSkillLocale(locale: AgentsSkillLocale): void {
  activeLocale = locale;
}

export function getAgentsSkillLocale(): AgentsSkillLocale {
  return activeLocale;
}

export function normalizeAgentsSkillLocale(tag: string | null | undefined): AgentsSkillLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

export function translateAgentsSkillText(
  key: AgentsSkillMessageKey | string,
  params?: Record<string, string | number>,
  locale: AgentsSkillLocale = activeLocale,
): string {
  const template =
    AGENTS_SKILL_MESSAGES[locale]?.[key] ??
    AGENTS_SKILL_MESSAGES[DEFAULT_AGENTS_SKILL_LOCALE][key] ??
    key;
  if (!params) {
    return template;
  }
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
    template,
  );
}
