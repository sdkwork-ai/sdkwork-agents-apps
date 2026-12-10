import { agentsKnowledgeDiscoverEnUs } from "./en-US/agents/knowledge/discover";
import { agentsKnowledgeDiscoverZhCn } from "./zh-CN/agents/knowledge/discover";

export type AgentsKnowledgeLocale = "zh-CN" | "en-US";

export type AgentsKnowledgeMessageKey =
  | keyof typeof agentsKnowledgeDiscoverZhCn
  | keyof typeof agentsKnowledgeDiscoverEnUs;

export type AgentsKnowledgeMessages = Record<string, string>;

export const AGENTS_KNOWLEDGE_MESSAGES: Record<
  AgentsKnowledgeLocale,
  AgentsKnowledgeMessages
> = {
  "zh-CN": agentsKnowledgeDiscoverZhCn,
  "en-US": agentsKnowledgeDiscoverEnUs,
};

export const DEFAULT_AGENTS_KNOWLEDGE_LOCALE: AgentsKnowledgeLocale = "zh-CN";

let activeLocale: AgentsKnowledgeLocale = DEFAULT_AGENTS_KNOWLEDGE_LOCALE;

export function configureAgentsKnowledgeLocale(locale: AgentsKnowledgeLocale): void {
  activeLocale = locale;
}

export function getAgentsKnowledgeLocale(): AgentsKnowledgeLocale {
  return activeLocale;
}

export function normalizeAgentsKnowledgeLocale(
  tag: string | null | undefined,
): AgentsKnowledgeLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

export function translateAgentsKnowledgeText(
  key: AgentsKnowledgeMessageKey | string,
  params?: Record<string, string | number>,
  locale: AgentsKnowledgeLocale = activeLocale,
): string {
  const template =
    AGENTS_KNOWLEDGE_MESSAGES[locale]?.[key] ??
    AGENTS_KNOWLEDGE_MESSAGES[DEFAULT_AGENTS_KNOWLEDGE_LOCALE][key] ??
    key;
  if (!params) {
    return template;
  }
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
    template,
  );
}
