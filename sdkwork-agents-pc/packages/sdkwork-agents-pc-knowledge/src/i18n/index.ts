import { agentsPcKnowledgeDiscoverEnUs } from "./en-US/agents/knowledge/discover";
import { agentsPcKnowledgeDiscoverZhCn } from "./zh-CN/agents/knowledge/discover";

export type AgentsPcKnowledgeLocale = "zh-CN" | "en-US";

export type AgentsPcKnowledgeMessageKey =
  | keyof typeof agentsPcKnowledgeDiscoverZhCn
  | keyof typeof agentsPcKnowledgeDiscoverEnUs;

export type AgentsPcKnowledgeMessages = Record<string, string>;

export const AGENTS_PC_KNOWLEDGE_MESSAGES: Record<
  AgentsPcKnowledgeLocale,
  AgentsPcKnowledgeMessages
> = {
  "zh-CN": agentsPcKnowledgeDiscoverZhCn,
  "en-US": agentsPcKnowledgeDiscoverEnUs,
};

export const DEFAULT_AGENTS_PC_KNOWLEDGE_LOCALE: AgentsPcKnowledgeLocale = "zh-CN";

let activeLocale: AgentsPcKnowledgeLocale = DEFAULT_AGENTS_PC_KNOWLEDGE_LOCALE;

export function configureAgentsPcKnowledgeLocale(locale: AgentsPcKnowledgeLocale): void {
  activeLocale = locale;
}

export function getAgentsPcKnowledgeLocale(): AgentsPcKnowledgeLocale {
  return activeLocale;
}

export function normalizeAgentsPcKnowledgeLocale(
  tag: string | null | undefined,
): AgentsPcKnowledgeLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

export function translateAgentsPcKnowledgeText(
  key: AgentsPcKnowledgeMessageKey | string,
  params?: Record<string, string | number>,
  locale: AgentsPcKnowledgeLocale = activeLocale,
): string {
  const template =
    AGENTS_PC_KNOWLEDGE_MESSAGES[locale]?.[key] ??
    AGENTS_PC_KNOWLEDGE_MESSAGES[DEFAULT_AGENTS_PC_KNOWLEDGE_LOCALE][key] ??
    key;
  if (!params) {
    return template;
  }
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
    template,
  );
}
