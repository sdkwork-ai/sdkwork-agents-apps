/**
 * Thin i18n boundary for the connector capability.
 *
 * Authored copy lives in the per-locale fragments next to this file
 * (`I18N_SPEC.md` section 6.1). This module only types, resolves, and
 * re-exports them; the host injects the active locale (`I18N_SPEC.md` section 7).
 */

import { agentsMpConnectorDiscoverEnUs } from "./en-US/agents/connector/discover";
import { agentsMpConnectorDiscoverZhCn } from "./zh-CN/agents/connector/discover";

export type AgentsMpConnectorLocale = "zh-CN" | "en-US";

export type AgentsMpConnectorMessageKey =
  | keyof typeof agentsMpConnectorDiscoverZhCn
  | keyof typeof agentsMpConnectorDiscoverEnUs;

export const AGENTS_MP_CONNECTOR_MESSAGES: Record<
  AgentsMpConnectorLocale,
  Record<string, string>
> = {
  "zh-CN": agentsMpConnectorDiscoverZhCn,
  "en-US": agentsMpConnectorDiscoverEnUs,
};

export const DEFAULT_AGENTS_MP_CONNECTOR_LOCALE: AgentsMpConnectorLocale = "zh-CN";

let activeLocale: AgentsMpConnectorLocale = DEFAULT_AGENTS_MP_CONNECTOR_LOCALE;

/** Host injection point for the active locale. */
export function configureAgentsMpConnectorLocale(locale: AgentsMpConnectorLocale): void {
  activeLocale = locale;
}

export function getAgentsMpConnectorLocale(): AgentsMpConnectorLocale {
  return activeLocale;
}

export function normalizeAgentsMpConnectorLocale(
  tag: string | null | undefined,
): AgentsMpConnectorLocale {
  return typeof tag === "string" && tag.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

/** Translates a connector key, interpolating `{{name}}` placeholders. */
export function translateAgentsMpConnectorText(
  key: string,
  params?: Record<string, string>,
  locale: AgentsMpConnectorLocale = activeLocale,
): string {
  const template =
    AGENTS_MP_CONNECTOR_MESSAGES[locale]?.[key] ??
    AGENTS_MP_CONNECTOR_MESSAGES[DEFAULT_AGENTS_MP_CONNECTOR_LOCALE][key] ??
    key;
  if (!params) return template;
  return Object.entries(params).reduce(
    (value, [name, replacement]) => value.replaceAll("{{" + name + "}}", replacement),
    template,
  );
}
