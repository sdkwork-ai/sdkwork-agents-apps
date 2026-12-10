/**
 * Thin i18n boundary for the expert capability.
 *
 * Authored copy lives in the per-locale fragments next to this file
 * (`I18N_SPEC.md` section 6.1). This module only types, resolves, and
 * re-exports them; the host injects the active locale (`I18N_SPEC.md` section 7).
 */

import { agentsMpExpertDiscoverEnUs } from "./en-US/agents/expert/discover";
import { agentsMpExpertDiscoverZhCn } from "./zh-CN/agents/expert/discover";
import type { AgentsMpExpertCard, AgentsMpExpertDetail } from "../types";

export type AgentsMpExpertLocale = "zh-CN" | "en-US";

export type AgentsMpExpertMessageKey =
  | keyof typeof agentsMpExpertDiscoverZhCn
  | keyof typeof agentsMpExpertDiscoverEnUs;

export const AGENTS_MP_EXPERT_MESSAGES: Record<
  AgentsMpExpertLocale,
  Record<string, string>
> = {
  "zh-CN": agentsMpExpertDiscoverZhCn,
  "en-US": agentsMpExpertDiscoverEnUs,
};

export const DEFAULT_AGENTS_MP_EXPERT_LOCALE: AgentsMpExpertLocale = "zh-CN";

let activeLocale: AgentsMpExpertLocale = DEFAULT_AGENTS_MP_EXPERT_LOCALE;

/** Host injection point for the active locale. */
export function configureAgentsMpExpertLocale(locale: AgentsMpExpertLocale): void {
  activeLocale = locale;
}

export function getAgentsMpExpertLocale(): AgentsMpExpertLocale {
  return activeLocale;
}

export function normalizeAgentsMpExpertLocale(
  tag: string | null | undefined,
): AgentsMpExpertLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

/** Translates an expert key, interpolating `{{name}}` placeholders. */
export function translateAgentsMpExpertText(
  key: string,
  params?: Record<string, string>,
  locale: AgentsMpExpertLocale = activeLocale,
): string {
  const template =
    AGENTS_MP_EXPERT_MESSAGES[locale]?.[key] ??
    AGENTS_MP_EXPERT_MESSAGES[DEFAULT_AGENTS_MP_EXPERT_LOCALE][key] ??
    key;
  if (!params) return template;
  return Object.entries(params).reduce(
    (value, [name, replacement]) => value.replaceAll("{{" + name + "}}", replacement),
    template,
  );
}

/** Localized expert/division label with a deterministic fallback. */
export function resolveAgentsMpExpertLabel(
  record: Pick<AgentsMpExpertCard, "name" | "nameEn">,
  locale: AgentsMpExpertLocale = activeLocale,
): string {
  return locale === "en-US" ? record.nameEn || record.name : record.name || record.nameEn;
}

/** Localized expert description with a deterministic fallback. */
export function resolveAgentsMpExpertDescription(
  record: Pick<AgentsMpExpertDetail, "description" | "descriptionEn">,
  locale: AgentsMpExpertLocale = activeLocale,
): string {
  if (locale === "en-US") {
    return record.descriptionEn || record.description;
  }
  return record.description || record.descriptionEn;
}
