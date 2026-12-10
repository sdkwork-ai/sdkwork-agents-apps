/**
 * Thin i18n boundary for the knowledge capability.
 *
 * Authored copy lives in the per-locale fragments next to this file
 * (`I18N_SPEC.md` section 6.1). This module only types, resolves, and
 * re-exports them; the host injects the active locale (`I18N_SPEC.md` section 7).
 */

import { agentsMpKnowledgeDiscoverEnUs } from "./en-US/agents/knowledge/discover";
import { agentsMpKnowledgeDiscoverZhCn } from "./zh-CN/agents/knowledge/discover";

export type AgentsMpKnowledgeLocale = "zh-CN" | "en-US";

export type AgentsMpKnowledgeMessageKey =
  | keyof typeof agentsMpKnowledgeDiscoverZhCn
  | keyof typeof agentsMpKnowledgeDiscoverEnUs;

export const AGENTS_MP_KNOWLEDGE_MESSAGES: Record<
  AgentsMpKnowledgeLocale,
  Record<string, string>
> = {
  "zh-CN": agentsMpKnowledgeDiscoverZhCn,
  "en-US": agentsMpKnowledgeDiscoverEnUs,
};

export const DEFAULT_AGENTS_MP_KNOWLEDGE_LOCALE: AgentsMpKnowledgeLocale = "zh-CN";

let activeLocale: AgentsMpKnowledgeLocale = DEFAULT_AGENTS_MP_KNOWLEDGE_LOCALE;

/** Host injection point for the active locale. */
export function configureAgentsMpKnowledgeLocale(locale: AgentsMpKnowledgeLocale): void {
  activeLocale = locale;
}

export function getAgentsMpKnowledgeLocale(): AgentsMpKnowledgeLocale {
  return activeLocale;
}

export function normalizeAgentsMpKnowledgeLocale(
  tag: string | null | undefined,
): AgentsMpKnowledgeLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

/** Translates a knowledge key, interpolating `{{name}}` placeholders. */
export function translateAgentsMpKnowledgeText(
  key: string,
  params?: Record<string, string>,
  locale: AgentsMpKnowledgeLocale = activeLocale,
): string {
  const template =
    AGENTS_MP_KNOWLEDGE_MESSAGES[locale]?.[key] ??
    AGENTS_MP_KNOWLEDGE_MESSAGES[DEFAULT_AGENTS_MP_KNOWLEDGE_LOCALE][key] ??
    key;
  if (!params) return template;
  return Object.entries(params).reduce(
    (value, [name, replacement]) => value.replaceAll("{{" + name + "}}", replacement),
    template,
  );
}
