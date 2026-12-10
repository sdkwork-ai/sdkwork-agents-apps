/**
 * Thin i18n boundary for the skill capability.
 *
 * Authored copy lives in the per-locale fragments next to this file
 * (`I18N_SPEC.md` section 6.1). This module only types, resolves, and
 * re-exports them; the host injects the active locale (`I18N_SPEC.md` section 7).
 */

import { agentsMpSkillDiscoverEnUs } from "./en-US/agents/skill/discover";
import { agentsMpSkillDiscoverZhCn } from "./zh-CN/agents/skill/discover";

export type AgentsMpSkillLocale = "zh-CN" | "en-US";

export type AgentsMpSkillMessageKey =
  | keyof typeof agentsMpSkillDiscoverZhCn
  | keyof typeof agentsMpSkillDiscoverEnUs;

export const AGENTS_MP_SKILL_MESSAGES: Record<AgentsMpSkillLocale, Record<string, string>> = {
  "zh-CN": agentsMpSkillDiscoverZhCn,
  "en-US": agentsMpSkillDiscoverEnUs,
};

export const DEFAULT_AGENTS_MP_SKILL_LOCALE: AgentsMpSkillLocale = "zh-CN";

let activeLocale: AgentsMpSkillLocale = DEFAULT_AGENTS_MP_SKILL_LOCALE;

/** Host injection point for the active locale. */
export function configureAgentsMpSkillLocale(locale: AgentsMpSkillLocale): void {
  activeLocale = locale;
}

export function getAgentsMpSkillLocale(): AgentsMpSkillLocale {
  return activeLocale;
}

export function normalizeAgentsMpSkillLocale(tag: string | null | undefined): AgentsMpSkillLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

/** Translates a skill key, interpolating `{{name}}` placeholders. */
export function translateAgentsMpSkillText(
  key: string,
  params?: Record<string, string>,
  locale: AgentsMpSkillLocale = activeLocale,
): string {
  const template =
    AGENTS_MP_SKILL_MESSAGES[locale]?.[key] ??
    AGENTS_MP_SKILL_MESSAGES[DEFAULT_AGENTS_MP_SKILL_LOCALE][key] ??
    key;
  if (!params) return template;
  return Object.entries(params).reduce(
    (value, [name, replacement]) => value.replaceAll("{{" + name + "}}", replacement),
    template,
  );
}
