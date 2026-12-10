import { agentsConnectorDiscoverEnUs } from "./en-US/agents/connector/discover";
import { agentsConnectorDiscoverZhCn } from "./zh-CN/agents/connector/discover";

export type AgentsConnectorLocale = "zh-CN" | "en-US";

export type AgentsConnectorMessageKey =
  | keyof typeof agentsConnectorDiscoverZhCn
  | keyof typeof agentsConnectorDiscoverEnUs;

export type AgentsConnectorMessages = Record<string, string>;

export const AGENTS_CONNECTOR_MESSAGES: Record<
  AgentsConnectorLocale,
  AgentsConnectorMessages
> = {
  "zh-CN": agentsConnectorDiscoverZhCn,
  "en-US": agentsConnectorDiscoverEnUs,
};

export const DEFAULT_AGENTS_CONNECTOR_LOCALE: AgentsConnectorLocale = "zh-CN";

let activeLocale: AgentsConnectorLocale = DEFAULT_AGENTS_CONNECTOR_LOCALE;

export function configureAgentsConnectorLocale(locale: AgentsConnectorLocale): void {
  activeLocale = locale;
}

export function getAgentsConnectorLocale(): AgentsConnectorLocale {
  return activeLocale;
}

export function normalizeAgentsConnectorLocale(
  tag: string | null | undefined,
): AgentsConnectorLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

export function translateAgentsConnectorText(
  key: AgentsConnectorMessageKey | string,
  params?: Record<string, string | number>,
  locale: AgentsConnectorLocale = activeLocale,
): string {
  const template =
    AGENTS_CONNECTOR_MESSAGES[locale]?.[key] ??
    AGENTS_CONNECTOR_MESSAGES[DEFAULT_AGENTS_CONNECTOR_LOCALE][key] ??
    key;
  if (!params) {
    return template;
  }
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
    template,
  );
}
