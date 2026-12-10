import { agentsPcConnectorDiscoverEnUs } from "./en-US/agents/connector/discover";
import { agentsPcConnectorDiscoverZhCn } from "./zh-CN/agents/connector/discover";

export type AgentsPcConnectorLocale = "zh-CN" | "en-US";

export type AgentsPcConnectorMessageKey =
  | keyof typeof agentsPcConnectorDiscoverZhCn
  | keyof typeof agentsPcConnectorDiscoverEnUs;

export type AgentsPcConnectorMessages = Record<string, string>;

export const AGENTS_PC_CONNECTOR_MESSAGES: Record<
  AgentsPcConnectorLocale,
  AgentsPcConnectorMessages
> = {
  "zh-CN": agentsPcConnectorDiscoverZhCn,
  "en-US": agentsPcConnectorDiscoverEnUs,
};

export const DEFAULT_AGENTS_PC_CONNECTOR_LOCALE: AgentsPcConnectorLocale = "zh-CN";

let activeLocale: AgentsPcConnectorLocale = DEFAULT_AGENTS_PC_CONNECTOR_LOCALE;

export function configureAgentsPcConnectorLocale(locale: AgentsPcConnectorLocale): void {
  activeLocale = locale;
}

export function getAgentsPcConnectorLocale(): AgentsPcConnectorLocale {
  return activeLocale;
}

export function normalizeAgentsPcConnectorLocale(
  tag: string | null | undefined,
): AgentsPcConnectorLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

export function translateAgentsPcConnectorText(
  key: AgentsPcConnectorMessageKey | string,
  params?: Record<string, string | number>,
  locale: AgentsPcConnectorLocale = activeLocale,
): string {
  const template =
    AGENTS_PC_CONNECTOR_MESSAGES[locale]?.[key] ??
    AGENTS_PC_CONNECTOR_MESSAGES[DEFAULT_AGENTS_PC_CONNECTOR_LOCALE][key] ??
    key;
  if (!params) {
    return template;
  }
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
    template,
  );
}
