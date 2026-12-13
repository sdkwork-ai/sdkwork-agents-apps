import {
  defineSdkworkI18nRuntimeConfig,
  normalizeSdkworkLocale,
} from '@sdkwork/i18n-pc-react';

import { readAgentsPcPlatformSettingsValues } from '../settings/agentsSettings';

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

export function resolveAgentsInitialLocale(): string {
  if (typeof window === 'undefined') {
    return agentsI18nRuntimeConfig.defaultLocale;
  }

  // The platform settings center owns the interface language. Only a persisted
  // value counts: the catalog default (`zh-CN`) must not override the browser
  // negotiation for a first-time English visitor.
  const platformLocale = readAgentsPcPlatformSettingsValues()[AGENTS_PC_SETTINGS_LANGUAGE_ID];
  if (typeof platformLocale === 'string' && platformLocale.trim()) {
    return normalizeSdkworkLocale(platformLocale, agentsI18nRuntimeConfig);
  }

  try {
    const explicitLocale = window.localStorage.getItem(AGENTS_PC_EXPLICIT_LOCALE_KEY);
    if (explicitLocale) {
      return normalizeSdkworkLocale(explicitLocale, agentsI18nRuntimeConfig);
    }
  } catch {
    // A blocked storage surface falls through to the browser languages.
  }

  const browserLocales = [window.navigator.language, ...(window.navigator.languages ?? [])];
  for (const browserLocale of browserLocales) {
    if (!browserLocale) {
      continue;
    }
    if (browserLocale.toLowerCase().startsWith('zh')) {
      return 'zh-CN';
    }
    return normalizeSdkworkLocale(browserLocale, agentsI18nRuntimeConfig);
  }

  return agentsI18nRuntimeConfig.defaultLocale;
}

/** Persists the explicit preference used by the legacy boot fallback. */
export function persistAgentsPcLocalePreference(locale: string): void {
  try {
    window.localStorage.setItem(
      AGENTS_PC_EXPLICIT_LOCALE_KEY,
      normalizeSdkworkLocale(locale, agentsI18nRuntimeConfig),
    );
  } catch {
    // Storage may be blocked; the platform settings value still reloads us.
  }
}
