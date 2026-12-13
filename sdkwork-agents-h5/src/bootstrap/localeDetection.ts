/**
 * Operating-system and browser locale detection for the H5 client.
 *
 * `I18N_SPEC.md` section 7 keeps locale selection in the application
 * bootstrap, so this module is framework-free: it inspects the browser language
 * preference list, the operating-system locale the JavaScript runtime exposes,
 * and the OS/browser platform families, then resolves the first supported
 * locale. A persisted user preference is applied by `bootstrap/i18n.ts` before
 * this module runs.
 *
 * Synchronous web APIs are the only authority here. Browsers do not expose the
 * raw OS display language; `Intl.DateTimeFormat().resolvedOptions().locale`
 * is the runtime's default locale and follows the operating-system regional
 * settings on Windows/macOS/Linux and the browser UI language elsewhere, so it
 * is used as the OS signal after the browser's ordered preference list.
 *
 * This is the same algorithm as the PC twin
 * (`apps/sdkwork-agents-pc/src/bootstrap/localeDetection.ts`); the two app roots
 * ship independently, so each owns its bootstrap probe. The
 * `tests/locale-detection.test.ts` parity contract fails when the algorithms or
 * the `<html lang>` boot scripts drift.
 */

export type LocalePlatformFamily =
  | 'android'
  | 'chromeos'
  | 'ios'
  | 'linux'
  | 'macos'
  | 'unknown'
  | 'windows';

export type LocaleBrowserFamily =
  | 'chrome'
  | 'edge'
  | 'firefox'
  | 'opera'
  | 'safari'
  | 'samsung'
  | 'unknown'
  | 'webview';

export type LocaleSelectionSource =
  | 'application-default'
  | 'browser-language'
  | 'operating-system-language';

/** The subset of `navigator` this module reads. */
export interface LocaleNavigatorLike {
  language?: string | null;
  languages?: readonly string[] | null;
  maxTouchPoints?: number | null;
  platform?: string | null;
  userAgent?: string | null;
  userAgentData?: LocaleUserAgentDataLike | null;
}

/** Chromium's user-agent client hints, read synchronously. */
export interface LocaleUserAgentDataLike {
  languages?: readonly string[] | null;
  platform?: string | null;
}

/** Injectable runtime sources so the bootstrap can be tested off-browser. */
export interface LocaleRuntimeSources {
  navigator?: LocaleNavigatorLike | null;
  resolveIntlLocale?: () => string | null;
}

export interface LocaleEnvironmentSnapshot {
  browser: LocaleBrowserFamily;
  /** Browser UI language preferences, most preferred first. */
  browserLanguages: readonly string[];
  navigatorLanguage: string | null;
  /** OS-following default locale reported by the JavaScript runtime. */
  operatingSystemLocale: string | null;
  platform: LocalePlatformFamily;
}

export interface LocaleSelectionConfig {
  defaultLocale: string;
  supportedLocales: readonly string[];
}

export interface LocaleSelection {
  /** Every locale candidate considered, in priority order. */
  candidates: readonly string[];
  environment: LocaleEnvironmentSnapshot;
  locale: string;
  source: LocaleSelectionSource;
}

function readNavigator(): LocaleNavigatorLike | null {
  return typeof navigator === 'undefined' ? null : (navigator as unknown as LocaleNavigatorLike);
}

function readIntlLocale(): string | null {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    return locale && locale !== 'und' ? locale : null;
  } catch {
    return null;
  }
}

function canonicalizeLocale(tag: string | null | undefined): string | null {
  const candidate = typeof tag === 'string' ? tag.replace(/_/gu, '-').trim() : '';
  if (!candidate) {
    return null;
  }
  try {
    const canonical = Intl.getCanonicalLocales(candidate)[0];
    if (!canonical || canonical.toLowerCase() === 'und') {
      return null;
    }
    return canonical;
  } catch {
    return null;
  }
}

function mapClientHintPlatform(
  platform: string | null | undefined,
): LocalePlatformFamily | null {
  const text = (platform ?? '').toLowerCase();
  if (!text) {
    return null;
  }
  if (text.includes('android')) {
    return 'android';
  }
  if (
    text.includes('ios') ||
    text.includes('ipad') ||
    text.includes('iphone') ||
    text.includes('ipod')
  ) {
    return 'ios';
  }
  if (
    text.includes('cros') ||
    text.includes('chrome os') ||
    text.includes('chromeos')
  ) {
    return 'chromeos';
  }
  if (text.includes('windows')) {
    return 'windows';
  }
  if (text.includes('mac')) {
    return 'macos';
  }
  if (text.includes('linux')) {
    return 'linux';
  }
  return null;
}

/**
 * Classifies the operating-system family from the client hints platform, the
 * legacy `navigator.platform`, and the user-agent string.
 */
export function detectLocalePlatform(
  nav: LocaleNavigatorLike | null | undefined,
): LocalePlatformFamily {
  const clientHintPlatform = mapClientHintPlatform(nav?.userAgentData?.platform);
  if (clientHintPlatform) {
    // iPadOS 13+ may report a desktop macOS platform; touch points disambiguate.
    return clientHintPlatform === 'macos' && (nav?.maxTouchPoints ?? 0) > 1
      ? 'ios'
      : clientHintPlatform;
  }

  const text = `${nav?.platform ?? ''} ${nav?.userAgent ?? ''}`.trim().toLowerCase();
  if (!text) {
    return 'unknown';
  }
  // Android user agents contain "Linux"; iOS user agents may contain
  // "Mac OS X" on iPadOS, so the more specific families are checked first.
  if (text.includes('android')) {
    return 'android';
  }
  if (text.includes('iphone') || text.includes('ipad') || text.includes('ipod')) {
    return 'ios';
  }
  if (
    text.includes('cros') ||
    text.includes('chrome os') ||
    text.includes('chromeos')
  ) {
    return 'chromeos';
  }
  if (text.includes('windows') || text.includes('win32') || text.includes('win64')) {
    return 'windows';
  }
  if (
    text.includes('mac os x') ||
    text.includes('macintosh') ||
    text.includes('macintel') ||
    text.includes('darwin')
  ) {
    // iPadOS 13+ reports a desktop macOS user agent; touch points disambiguate.
    return (nav?.maxTouchPoints ?? 0) > 1 ? 'ios' : 'macos';
  }
  if (text.includes('linux') || text.includes('x11')) {
    return 'linux';
  }
  return 'unknown';
}

/**
 * Classifies the browser engine family from the user-agent string. Chromium
 * embedded surfaces (WebView) are reported separately from Chrome.
 */
export function detectLocaleBrowser(
  nav: LocaleNavigatorLike | null | undefined,
): LocaleBrowserFamily {
  const userAgent = nav?.userAgent ?? '';
  if (!userAgent) {
    return 'unknown';
  }
  if (/SamsungBrowser\//iu.test(userAgent)) {
    return 'samsung';
  }
  if (/OPR\/|Opera[ /]/iu.test(userAgent)) {
    return 'opera';
  }
  if (/Edg(?:e|A|iOS)?\//iu.test(userAgent)) {
    return 'edge';
  }
  if (/Firefox\/|FxiOS\//iu.test(userAgent)) {
    return 'firefox';
  }
  if (/;\s*wv\)/iu.test(userAgent) || /WebView/iu.test(userAgent)) {
    return 'webview';
  }
  if (/Chrome\/|CriOS\//iu.test(userAgent)) {
    return 'chrome';
  }
  if (/Safari\//iu.test(userAgent)) {
    return 'safari';
  }
  return 'unknown';
}

function uniqueLocaleTags(tags: Iterable<string>): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const tag of tags) {
    const normalized = tag.trim();
    if (!normalized) {
      continue;
    }
    const key = normalized.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    output.push(normalized);
  }
  return output;
}

/** Ordered browser UI language preferences, most preferred first. */
export function detectBrowserLanguages(
  nav: LocaleNavigatorLike | null | undefined,
): string[] {
  const preferred: string[] = [
    ...(nav?.userAgentData?.languages ?? []),
    ...(nav?.languages ?? []),
  ];
  if (nav?.language) {
    preferred.push(nav.language);
  }
  return uniqueLocaleTags(preferred);
}

/** Collects the OS, browser, and language signals in one immutable snapshot. */
export function detectLocaleEnvironment(
  sources: LocaleRuntimeSources = {},
): LocaleEnvironmentSnapshot {
  const nav = sources.navigator ?? readNavigator();
  const resolveIntlLocale = sources.resolveIntlLocale ?? readIntlLocale;
  const browserLanguages = detectBrowserLanguages(nav);
  return {
    browser: detectLocaleBrowser(nav),
    browserLanguages,
    navigatorLanguage: canonicalizeLocale(nav?.language) ?? null,
    operatingSystemLocale: canonicalizeLocale(resolveIntlLocale()),
    platform: detectLocalePlatform(nav),
  };
}

/** Every candidate in priority order: browser list, OS locale, navigator. */
export function collectLocaleCandidates(
  environment: LocaleEnvironmentSnapshot,
): string[] {
  return uniqueLocaleTags([
    ...environment.browserLanguages,
    ...(environment.operatingSystemLocale ? [environment.operatingSystemLocale] : []),
    ...(environment.navigatorLanguage ? [environment.navigatorLanguage] : []),
  ]);
}

/**
 * Matches one BCP 47 candidate against the supported locales.
 *
 * Exact tags win; otherwise the primary language decides (`zh-TW`, `zh-Hant`,
 * `en-GB` all map onto the two catalogs this client authors). A region affinity
 * breaks ties when several supported locales share the language.
 */
function matchLocaleCandidate(
  candidate: string | null | undefined,
  supportedLocales: readonly string[],
): string | null {
  const canonical = canonicalizeLocale(candidate);
  if (!canonical) {
    return null;
  }
  const lower = canonical.toLowerCase();
  const exact = supportedLocales.find((supported) => supported.toLowerCase() === lower);
  if (exact) {
    return exact;
  }

  const primary = lower.split('-')[0] ?? '';
  const sameLanguage = supportedLocales.filter(
    (supported) => (supported.toLowerCase().split('-')[0] ?? '') === primary,
  );
  if (sameLanguage.length === 0) {
    return null;
  }
  if (sameLanguage.length === 1) {
    return sameLanguage[0] ?? null;
  }

  const parts = lower.split('-');
  const region = parts
    .slice(1)
    .find((part) => /^[a-z]{2}$/u.test(part))
    ?.toUpperCase();
  if (region) {
    const regionMatch = sameLanguage.find((supported) =>
      supported
        .split('-')
        .slice(1)
        .some((part) => part.toUpperCase() === region),
    );
    if (regionMatch) {
      return regionMatch;
    }
  }
  return sameLanguage[0] ?? null;
}

function readPrimaryLanguage(locale: string): string {
  return locale.toLowerCase().split('-')[0] ?? '';
}

function firstSupportedBrowserLocale(
  browserLanguages: readonly string[],
  supportedLocales: readonly string[],
): string | null {
  for (const candidate of browserLanguages) {
    const locale = matchLocaleCandidate(candidate, supportedLocales);
    if (locale) {
      return locale;
    }
  }
  return null;
}

/**
 * Resolves the supported locale for an environment snapshot.
 *
 * The browser preference list decides, with one OS override: a generic English
 * preference (`en`, `en-US`, `en-GB`) does not outrank a supported
 * operating-system language. Windows profiles commonly ship an English-first
 * Accept-Language list on a Chinese system, so the OS regional setting is the
 * stronger signal there. Any other browser choice wins over the OS, and an
 * explicit persisted preference is applied before this function runs.
 */
export function resolveDetectedLocale(
  config: LocaleSelectionConfig,
  environment: LocaleEnvironmentSnapshot = detectLocaleEnvironment(),
): LocaleSelection {
  const candidates = collectLocaleCandidates(environment);
  const browserMatch = firstSupportedBrowserLocale(
    environment.browserLanguages,
    config.supportedLocales,
  );
  const operatingSystemMatch = matchLocaleCandidate(
    environment.operatingSystemLocale,
    config.supportedLocales,
  );

  if (
    browserMatch &&
    operatingSystemMatch &&
    readPrimaryLanguage(browserMatch) === 'en' &&
    readPrimaryLanguage(operatingSystemMatch) !== 'en'
  ) {
    return {
      candidates,
      environment,
      locale: operatingSystemMatch,
      source: 'operating-system-language',
    };
  }

  if (browserMatch) {
    return {
      candidates,
      environment,
      locale: browserMatch,
      source: 'browser-language',
    };
  }

  if (operatingSystemMatch) {
    return {
      candidates,
      environment,
      locale: operatingSystemMatch,
      source: 'operating-system-language',
    };
  }

  const fallback = matchLocaleCandidate(config.defaultLocale, config.supportedLocales);
  return {
    candidates,
    environment,
    locale: fallback ?? (config.supportedLocales[0] ?? config.defaultLocale),
    source: 'application-default',
  };
}
