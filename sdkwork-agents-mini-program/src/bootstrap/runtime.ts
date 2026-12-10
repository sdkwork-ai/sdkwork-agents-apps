import {
  configureAgentsMpAutomationLocale,
  type AgentsMpAutomationLocale,
} from "@sdkwork/agents-mp-automation";
import {
  configureAgentsMpConversationLocale,
  type AgentsMpConversationLocale,
} from "@sdkwork/agents-mp-conversation";
import {
  configureAgentsMpConnectorLocale,
  type AgentsMpConnectorLocale,
} from "@sdkwork/agents-mp-connector";
import { initDriveAppSdkClient } from "@sdkwork/agents-mp-core/sdk";
import {
  configureAgentsMpExpertLocale,
  type AgentsMpExpertLocale,
} from "@sdkwork/agents-mp-expert";
import {
  configureAgentsMpKnowledgeLocale,
  type AgentsMpKnowledgeLocale,
} from "@sdkwork/agents-mp-knowledge";
import {
  configureAgentsMpLibraryLocale,
  type AgentsMpLibraryLocale,
} from "@sdkwork/agents-mp-library";
import {
  configureAgentsMpProjectsLocale,
  type AgentsMpProjectsLocale,
} from "@sdkwork/agents-mp-projects";
import {
  configureAgentsMpSkillLocale,
  type AgentsMpSkillLocale,
} from "@sdkwork/agents-mp-skill";
import {
  configureAgentsMpShellLocale,
  normalizeAgentsMpShellLocale,
  type AgentsMpShellLocale,
} from "@sdkwork/agents-mp-shell";

import { registerHostAdapters } from "./hostAdapters";
import { readAgentsMpPlatformSettingValue } from "./platformSettingsSnapshot";
import { bootstrapSdkClients } from "./sdkClients";

export interface AgentsMiniProgramBootstrapOptions {
  appApiBaseUrl?: string;
  accessToken?: string;
  /** Overrides the host language tag; used by tests and preview tooling. */
  locale?: string;
}

/**
 * Resolves the active locale.
 *
 * This is the one place the mini program root reads the host locale; capability
 * packages receive it through `configureAgentsMp*Locale`
 * (`I18N_SPEC.md` section 7 — locale resolution belongs to the host).
 */
function resolveAgentsMiniProgramLocale(
  override: string | undefined,
  hostLocaleTag: string | undefined,
): AgentsMpShellLocale {
  // Single source: the platform settings value `language.locale` wins over the
  // host locale tag (APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md section 3).
  const stored = readAgentsMpPlatformSettingValue("language.locale");
  const storedLocale = typeof stored === "string" ? stored : undefined;
  return normalizeAgentsMpShellLocale(override ?? storedLocale ?? hostLocaleTag);
}

/**
 * Injects the resolved locale into every surface that owns copy.
 *
 * Called once during launch and again when the user switches language on the
 * settings page, so both paths share one implementation
 * (`I18N_SPEC.md` section 7).
 */
export function applyAgentsMiniProgramLocale(locale: AgentsMpShellLocale): void {
  configureAgentsMpShellLocale(locale);
  configureAgentsMpConversationLocale(locale as AgentsMpConversationLocale);
  configureAgentsMpLibraryLocale(locale as AgentsMpLibraryLocale);
  configureAgentsMpProjectsLocale(locale as AgentsMpProjectsLocale);
  configureAgentsMpAutomationLocale(locale as AgentsMpAutomationLocale);
  configureAgentsMpKnowledgeLocale(locale as AgentsMpKnowledgeLocale);
  configureAgentsMpExpertLocale(locale as AgentsMpExpertLocale);
  configureAgentsMpSkillLocale(locale as AgentsMpSkillLocale);
  configureAgentsMpConnectorLocale(locale as AgentsMpConnectorLocale);
}

/**
 * Composes the mini program runtime: platform adapters, SDK clients, and locale
 * injection. Capability services are constructed per page from the injected
 * clients so nothing reaches the network during launch.
 */
export function bootstrap(options: AgentsMiniProgramBootstrapOptions = {}) {
  const adapters = registerHostAdapters();
  const sdk = bootstrapSdkClients(options);
  const driveAppSdk = initDriveAppSdkClient();
  const locale = resolveAgentsMiniProgramLocale(options.locale, adapters.localeTag);

  applyAgentsMiniProgramLocale(locale);

  return { ready: true, locale, insets: adapters.insets, driveAppSdk, ...sdk };
}
