import {
  defineSdkworkI18nRuntimeConfig,
  normalizeSdkworkLocale,
} from '@sdkwork/i18n-pc-react';

import { readAgentsPcPlatformSettingsValues } from '../settings/agentsSettings';
import {
  detectLocaleEnvironment,
  resolveDetectedLocale,
  type LocaleRuntimeSources,
  type LocaleSelection,
} from '../bootstrap/localeDetection';

export const agentsI18nRuntimeConfig = defineSdkworkI18nRuntimeConfig({
  activeLocales: ['en-US', 'zh-CN'],
  defaultLocale: 'en-US',
  fallbackLocale: 'en-US',
  loadingStrategy: 'eager-core-lazy-feature',
  supportedLocales: ['en-US', 'zh-CN'],
});

/** Legacy per-app preference; kept as a fallback for existing browsers. */
export const AGENTS_PC_EXPLICIT_LOCALE_KEY = 'user_explicit_lang';

/** Platform setting that owns the interface language (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md`). */
export const AGENTS_PC_SETTINGS_LANGUAGE_ID = 'language.locale';

const AGENTS_PC_LOCALE_SELECTION_CONFIG = {
  defaultLocale: agentsI18nRuntimeConfig.defaultLocale,
  supportedLocales: agentsI18nRuntimeConfig.activeLocales,
} as const;

/**
 * Reads a persisted interface-language preference.
 *
 * The platform settings center is authoritative; the legacy key keeps older
 * browsers that predate it working. Only persisted values are read here: a
 * first-time visitor must fall through to the OS/browser probe instead of
 * inheriting the catalog default.
 */
function readPersistedAgentsPcLocale(): string | null {
  const platformLocale = readAgentsPcPlatformSettingsValues()[AGENTS_PC_SETTINGS_LANGUAGE_ID];
  if (typeof platformLocale === 'string' && platformLocale.trim()) {
    return normalizeSdkworkLocale(platformLocale, agentsI18nRuntimeConfig);
  }

  try {
    const explicitLocale = globalThis.localStorage?.getItem(AGENTS_PC_EXPLICIT_LOCALE_KEY);
    if (explicitLocale) {
      return normalizeSdkworkLocale(explicitLocale, agentsI18nRuntimeConfig);
    }
  } catch {
    // A blocked storage surface falls through to the OS/browser probe.
  }

  return null;
}

/**
 * The full adaptive selection for the current environment.
 *
 * Exposed for the settings/diagnostics surfaces and tests; the boot path only
 * needs the resolved tag from `resolveAgentsInitialLocale`.
 */
export function resolveAgentsPcLocaleSelection(
  sources: LocaleRuntimeSources = {},
): LocaleSelection {
  return resolveDetectedLocale(
    AGENTS_PC_LOCALE_SELECTION_CONFIG,
    detectLocaleEnvironment(sources),
  );
}

/**
 * Resolves the language the client boots in.
 *
 * Priority (`I18N_SPEC.md` section 2): persisted user preference, then the
 * browser language preference list, then the operating-system locale, then the
 * application default. The detected language is not persisted, so changing the
 * browser or OS language takes effect on the next visit.
 */
export function resolveAgentsInitialLocale(sources: LocaleRuntimeSources = {}): string {
  if (typeof window === 'undefined' && !sources.navigator) {
    return agentsI18nRuntimeConfig.defaultLocale;
  }

  return readPersistedAgentsPcLocale() ?? resolveAgentsPcLocaleSelection(sources).locale;
}

/** Persists the explicit preference used by the legacy boot fallback. */
export function persistAgentsPcLocalePreference(locale: string): void {
  try {
    globalThis.localStorage?.setItem(
      AGENTS_PC_EXPLICIT_LOCALE_KEY,
      normalizeSdkworkLocale(locale, agentsI18nRuntimeConfig),
    );
  } catch {
    // Storage may be blocked; the platform settings value still reloads us.
  }
}
