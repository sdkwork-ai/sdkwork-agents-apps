/**
 * Host locale injection.
 *
 * Locale resolution belongs to the host, not to feature packages
 * (`I18N_SPEC.md` section 7), so this module is the only place in the H5 root
 * that reads browser/OS locale signals. It delegates the probe to
 * `./localeDetection` and seeds every package's locale from the same resolved
 * value so no surface renders a different language than its siblings.
 */

import { configureAgentH5Locale, type AgentH5Locale } from "@sdkwork/agents-h5-agents";
import {
  configureAgentsAssetsLocale,
  type AgentsAssetsLocale,
} from "@sdkwork/agents-h5-assets";
import {
  configureAgentsCanvasLocale,
  type AgentsCanvasLocale,
} from "@sdkwork/agents-h5-canvas";
import {
  configureAgentsConversationLocale,
  type AgentsConversationLocale,
} from "@sdkwork/agents-h5-conversation";
import {
  configureAgentsCreativeLocale,
  type AgentsCreativeLocale,
} from "@sdkwork/agents-h5-creative";
import {
  configureAgentsInspirationLocale,
  type AgentsInspirationLocale,
} from "@sdkwork/agents-h5-inspiration";
import {
  configureAgentsMembershipLocale,
  type AgentsMembershipLocale,
} from "@sdkwork/agents-h5-membership";
import {
  configureAgentsProfileLocale,
  type AgentsProfileLocale,
} from "@sdkwork/agents-h5-profile";
import {
  configureAgentsSettingsLocale,
  type AgentsSettingsLocale,
} from "@sdkwork/agents-h5-settings";
import {
  configureAgentsAutomationLocale,
  type AgentsAutomationLocale,
} from "@sdkwork/agents-h5-automation";
import {
  configureAgentsConnectorLocale,
  type AgentsConnectorLocale,
} from "@sdkwork/agents-h5-connector";
import {
  configureAgentsExpertLocale,
  type AgentsExpertLocale,
} from "@sdkwork/agents-h5-expert";
import {
  configureAgentsKnowledgeLocale,
  type AgentsKnowledgeLocale,
} from "@sdkwork/agents-h5-knowledge";
import {
  configureAgentsSkillLocale,
  type AgentsSkillLocale,
} from "@sdkwork/agents-h5-skill";
import { configureAgentsLibraryLocale, type AgentsLibraryLocale } from "@sdkwork/agents-h5-library";
import { configureAgentsProjectsLocale, type AgentsProjectsLocale } from "@sdkwork/agents-h5-projects";
import { configureAgentsShellLocale, normalizeAgentsShellLocale } from "@sdkwork/agents-h5-shell";
import {
  detectLocaleEnvironment,
  resolveDetectedLocale,
  type LocaleRuntimeSources,
  type LocaleSelection,
} from "./localeDetection";

/** Locales this client authors catalogs for. */
export const AGENTS_H5_SUPPORTED_LOCALES = ["zh-CN", "en-US"] as const;

/** Local preference key; a stored value wins over OS/browser detection. */
export const AGENTS_H5_LOCALE_STORAGE_KEY = "sdkwork_agents_h5_locale";

/** Platform setting that owns the interface language (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md`). */
export const AGENTS_H5_SETTINGS_LANGUAGE_ID = "language.locale";

const AGENTS_H5_LOCALE_SELECTION_CONFIG = {
  defaultLocale: "zh-CN",
  supportedLocales: AGENTS_H5_SUPPORTED_LOCALES,
} as const;

/**
 * The full adaptive selection for the current environment.
 *
 * Exposed for diagnostics and tests; the boot path only needs the resolved tag
 * from `detectAgentsH5Locale`.
 */
export function resolveAgentsH5LocaleSelection(
  sources: LocaleRuntimeSources = {},
): LocaleSelection {
  return resolveDetectedLocale(
    AGENTS_H5_LOCALE_SELECTION_CONFIG,
    detectLocaleEnvironment(sources),
  );
}

/**
 * Resolves the language the H5 client boots in.
 *
 * Priority (`I18N_SPEC.md` section 2): persisted user preference, then the
 * browser language preference list, then the operating-system locale, then the
 * application default (`zh-CN`). The detected language is not persisted, so a
 * changed browser/OS language is honoured on the next visit.
 */
export function detectAgentsH5Locale(sources: LocaleRuntimeSources = {}): string {
  try {
    const stored = globalThis.localStorage?.getItem(AGENTS_H5_LOCALE_STORAGE_KEY);
    if (stored) {
      return normalizeAgentsShellLocale(stored);
    }
  } catch {
    // A blocked storage surface falls back to the OS/browser probe.
  }
  return resolveAgentsH5LocaleSelection(sources).locale;
}

/** Persists the chosen locale before the host reloads the app. */
export function setAgentsH5LocalePreference(tag: string): void {
  try {
    globalThis.localStorage?.setItem(AGENTS_H5_LOCALE_STORAGE_KEY, normalizeAgentsShellLocale(tag));
  } catch {
    // Storage may be blocked; the caller still reloads with the browser locale.
  }
}

/** Injects the resolved locale into every capability and shell package. */
export function configureAgentsH5Locale(tag: string = detectAgentsH5Locale()): void {
  const locale: AgentsConversationLocale &
    AgentsLibraryLocale &
    AgentsProjectsLocale &
    AgentsAutomationLocale &
    AgentsAssetsLocale &
    AgentsCanvasLocale &
    AgentsCreativeLocale &
    AgentsInspirationLocale &
    AgentsMembershipLocale &
    AgentsProfileLocale &
    AgentsSettingsLocale &
    AgentsKnowledgeLocale &
    AgentsExpertLocale &
    AgentsSkillLocale &
    AgentsConnectorLocale = normalizeAgentsShellLocale(tag);
  configureAgentsShellLocale(locale);
  configureAgentsConversationLocale(locale);
  configureAgentsLibraryLocale(locale);
  configureAgentsProjectsLocale(locale);
  configureAgentsAutomationLocale(locale);
  configureAgentsKnowledgeLocale(locale);
  configureAgentsExpertLocale(locale);
  configureAgentsSkillLocale(locale);
  configureAgentsConnectorLocale(locale);
  configureAgentsAssetsLocale(locale);
  configureAgentsCanvasLocale(locale);
  configureAgentsCreativeLocale(locale);
  configureAgentsInspirationLocale(locale);
  configureAgentsMembershipLocale(locale);
  configureAgentsProfileLocale(locale);
  configureAgentsSettingsLocale(locale);
  // The pre-existing mobile agent views use the short tag form.
  configureAgentH5Locale((tag.toLowerCase().startsWith("en") ? "en" : "zh") satisfies AgentH5Locale);

  // Hosts that embed this root read the projected locale from `<html lang>`
  // (`agentAdminCopy` in the PC family does the same). Keep it authoritative so
  // every package and any host-side copy table agree on one language.
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
}
