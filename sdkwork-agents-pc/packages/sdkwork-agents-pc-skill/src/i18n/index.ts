import { agentsPcSkillDiscoverEnUs } from "./en-US/agents/skill/discover";
import { agentsPcSkillDiscoverZhCn } from "./zh-CN/agents/skill/discover";

export type AgentsPcSkillLocale = "zh-CN" | "en-US";

export type AgentsPcSkillMessageKey =
  | keyof typeof agentsPcSkillDiscoverZhCn
  | keyof typeof agentsPcSkillDiscoverEnUs;

export type AgentsPcSkillMessages = Record<string, string>;

export const AGENTS_PC_SKILL_MESSAGES: Record<AgentsPcSkillLocale, AgentsPcSkillMessages> = {
  "zh-CN": agentsPcSkillDiscoverZhCn,
  "en-US": agentsPcSkillDiscoverEnUs,
};

export const DEFAULT_AGENTS_PC_SKILL_LOCALE: AgentsPcSkillLocale = "zh-CN";

let activeLocale: AgentsPcSkillLocale = DEFAULT_AGENTS_PC_SKILL_LOCALE;

export function configureAgentsPcSkillLocale(locale: AgentsPcSkillLocale): void {
  activeLocale = locale;
}

export function getAgentsPcSkillLocale(): AgentsPcSkillLocale {
  return activeLocale;
}

export function normalizeAgentsPcSkillLocale(
  tag: string | null | undefined,
): AgentsPcSkillLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

export function translateAgentsPcSkillText(
  key: AgentsPcSkillMessageKey | string,
  params?: Record<string, string | number>,
  locale: AgentsPcSkillLocale = activeLocale,
): string {
  const template =
    AGENTS_PC_SKILL_MESSAGES[locale]?.[key] ??
    AGENTS_PC_SKILL_MESSAGES[DEFAULT_AGENTS_PC_SKILL_LOCALE][key] ??
    key;
  if (!params) {
    return template;
  }
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
    template,
  );
}
