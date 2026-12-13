/**
 * Locale detection contract (`I18N_SPEC.md` sections 2 and 7).
 *
 * Covers the OS/browser probe used by the PC bootstrap and proves that the
 * `<html lang>` boot script in `index.html` resolves the same language as the
 * runtime for the same environment.
 *
 * Runs with `tsx --test` (no browser, no network).
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

import {
  detectLocaleBrowser,
  detectLocaleEnvironment,
  detectLocalePlatform,
  resolveDetectedLocale,
  type LocaleNavigatorLike,
  type LocaleSelectionConfig,
} from '../src/bootstrap/localeDetection';
import { resolveAgentsInitialLocale } from '../src/i18n/runtime';

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const SETTINGS_KEY = 'sdkwork.settings.v1:sdkwork-agents:user:-:-:default';

const selectionConfig: LocaleSelectionConfig = {
  defaultLocale: 'en-US',
  supportedLocales: ['en-US', 'zh-CN'],
};

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function readBootLocaleScript(): string {
  const match = /<script id="boot-locale">([\s\S]*?)<\/script>/u.exec(indexHtml);
  assert.ok(match, 'index.html must carry the <script id="boot-locale"> projection');
  return match[1] ?? '';
}

interface BootScenario {
  explicitLocale?: string | null;
  nav?: LocaleNavigatorLike | null;
  osLocale?: string | null;
  platformSettings?: Record<string, unknown>;
}

interface BootResult {
  lang: string;
  source: string;
}

function runBootLocaleScript(scenario: BootScenario): BootResult {
  const documentElement: { lang: string; dataset: Record<string, string> } = {
    lang: 'en',
    dataset: {},
  };
  const storage = {
    getItem(key: string): string | null {
      if (key === SETTINGS_KEY) {
        return scenario.platformSettings
          ? JSON.stringify({ schemaVersion: 1, values: scenario.platformSettings })
          : null;
      }
      if (key === 'user_explicit_lang') {
        return scenario.explicitLocale ?? null;
      }
      return null;
    },
  };
  const sandbox = {
    document: { documentElement },
    Intl: {
      DateTimeFormat: () => ({
        resolvedOptions: () => ({ locale: scenario.osLocale ?? 'en-US' }),
      }),
      getCanonicalLocales: (tag: string) => Intl.getCanonicalLocales(tag),
    },
    window: { localStorage: storage, navigator: scenario.nav ?? {} },
  };
  vm.runInNewContext(readBootLocaleScript(), sandbox);
  return {
    lang: documentElement.lang,
    source: documentElement.dataset['sdkLocaleSource'] ?? '',
  };
}

function resolveExpected(nav: LocaleNavigatorLike | null, osLocale: string | null): string {
  return resolveDetectedLocale(
    selectionConfig,
    detectLocaleEnvironment({
      navigator: nav ?? {},
      resolveIntlLocale: () => osLocale,
    }),
  ).locale;
}

test('detects the operating-system family from client hints, platform, and user agent', () => {
  assert.equal(detectLocalePlatform({ userAgentData: { platform: 'Windows' } }), 'windows');
  assert.equal(detectLocalePlatform({ userAgentData: { platform: 'macOS' } }), 'macos');
  assert.equal(detectLocalePlatform({ userAgentData: { platform: 'Android' } }), 'android');
  assert.equal(detectLocalePlatform({ userAgentData: { platform: 'iOS' } }), 'ios');
  assert.equal(detectLocalePlatform({ userAgentData: { platform: 'Chrome OS' } }), 'chromeos');
  assert.equal(detectLocalePlatform({ platform: 'MacIntel' }), 'macos');
  assert.equal(detectLocalePlatform({ platform: 'MacIntel', maxTouchPoints: 5 }), 'ios');
  assert.equal(
    detectLocalePlatform({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    }),
    'ios',
  );
  assert.equal(
    detectLocalePlatform({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    }),
    'android',
  );
  assert.equal(
    detectLocalePlatform({
      platform: 'Linux x86_64',
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    }),
    'linux',
  );
  assert.equal(
    detectLocalePlatform({
      userAgent: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    }),
    'chromeos',
  );
  assert.equal(detectLocalePlatform({}), 'unknown');
});

test('detects the browser family from the user agent', () => {
  assert.equal(detectLocaleBrowser({ userAgent: CHROME_UA }), 'chrome');
  assert.equal(detectLocaleBrowser({ userAgent: `${CHROME_UA} Edg/124.0.0.0` }), 'edge');
  assert.equal(
    detectLocaleBrowser({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0',
    }),
    'firefox',
  );
  assert.equal(
    detectLocaleBrowser({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
    }),
    'safari',
  );
  assert.equal(
    detectLocaleBrowser({
      userAgent: `${CHROME_UA} SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36`,
    }),
    'samsung',
  );
  assert.equal(
    detectLocaleBrowser({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) OPR/109.0.0.0 Safari/537.36',
    }),
    'opera',
  );
  assert.equal(
    detectLocaleBrowser({
      userAgent:
        'Mozilla/5.0 (Linux; Android 13; SM-S918B Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36',
    }),
    'webview',
  );
  assert.equal(detectLocaleBrowser({}), 'unknown');
});

test('lets the OS language override a generic English browser preference', () => {
  // The reported real-world case: Edge on a Chinese Windows profile ships
  // `en-US,zh-CN,en,en-GB`, while the OS regional setting is zh-CN.
  const selection = resolveDetectedLocale(
    selectionConfig,
    detectLocaleEnvironment({
      navigator: { languages: ['en-US', 'zh-CN', 'en', 'en-GB'] },
      resolveIntlLocale: () => 'zh-CN',
    }),
  );
  assert.equal(selection.locale, 'zh-CN');
  assert.equal(selection.source, 'operating-system-language');
});

test('keeps a non-English browser preference ahead of the OS locale', () => {
  const selection = resolveDetectedLocale(
    selectionConfig,
    detectLocaleEnvironment({
      navigator: { languages: ['zh-CN'] },
      resolveIntlLocale: () => 'en-US',
    }),
  );
  assert.equal(selection.locale, 'zh-CN');
  assert.equal(selection.source, 'browser-language');
});

test('keeps an English browser preference when the OS locale is unsupported', () => {
  const selection = resolveDetectedLocale(
    selectionConfig,
    detectLocaleEnvironment({
      navigator: { languages: ['en-US'] },
      resolveIntlLocale: () => 'de-DE',
    }),
  );
  assert.equal(selection.locale, 'en-US');
  assert.equal(selection.source, 'browser-language');
});

test('falls back to the OS locale when the browser list is unsupported', () => {
  const selection = resolveDetectedLocale(
    selectionConfig,
    detectLocaleEnvironment({
      navigator: { languages: ['fr-FR', 'de-DE'] },
      resolveIntlLocale: () => 'zh-Hant-TW',
    }),
  );
  assert.equal(selection.locale, 'zh-CN');
  assert.equal(selection.source, 'operating-system-language');
});

test('maps language variants onto the authored catalogs', () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ['zh', 'zh-CN'],
    ['zh-HK', 'zh-CN'],
    ['zh-Hant', 'zh-CN'],
    ['en', 'en-US'],
    ['en-GB', 'en-US'],
    ['en-AU', 'en-US'],
  ];
  for (const [candidate, expected] of cases) {
    const selection = resolveDetectedLocale(
      selectionConfig,
      detectLocaleEnvironment({
        navigator: { languages: [candidate] },
        resolveIntlLocale: () => null,
      }),
    );
    assert.equal(selection.locale, expected, candidate);
  }
});

test('defaults only when neither browser nor OS expose a supported language', () => {
  const selection = resolveDetectedLocale(
    selectionConfig,
    detectLocaleEnvironment({
      navigator: { languages: ['fr-FR'] },
      resolveIntlLocale: () => 'de-DE',
    }),
  );
  assert.equal(selection.locale, 'en-US');
  assert.equal(selection.source, 'application-default');
});

test('keeps the user-agent client hints ordering ahead of navigator.languages', () => {
  const selection = resolveDetectedLocale(
    selectionConfig,
    detectLocaleEnvironment({
      navigator: {
        languages: ['en-US'],
        userAgentData: { languages: ['zh-CN'] },
      },
      resolveIntlLocale: () => 'en-US',
    }),
  );
  assert.equal(selection.locale, 'zh-CN');
});

test('the <html lang> boot script agrees with the runtime across environments', () => {
  const scenarios: BootScenario[] = [
    { nav: { languages: ['zh-CN'] }, osLocale: 'en-US' },
    { nav: { languages: ['en-US'] }, osLocale: 'zh-CN' },
    { nav: { languages: ['en-US', 'zh-CN', 'en', 'en-GB'] }, osLocale: 'zh-CN' },
    { nav: { languages: ['en-GB'] }, osLocale: 'zh-CN' },
    { nav: { languages: ['zh-Hant-TW'] }, osLocale: 'en-US' },
    { nav: { languages: ['fr-FR'] }, osLocale: 'zh-CN' },
    { nav: { languages: ['fr-FR', 'de-DE'] }, osLocale: 'de-DE' },
    { nav: { languages: ['en-US'], userAgentData: { languages: ['zh-CN'] } }, osLocale: 'en-US' },
    { nav: {}, osLocale: 'en-US' },
  ];
  for (const scenario of scenarios) {
    const boot = runBootLocaleScript(scenario);
    assert.equal(
      boot.lang,
      resolveExpected(scenario.nav ?? {}, scenario.osLocale ?? null),
      JSON.stringify(scenario),
    );
  }
});

test('the <html lang> boot script honours persisted preferences before detection', () => {
  const platformPreference = runBootLocaleScript({
    nav: { languages: ['en-US'] },
    osLocale: 'en-US',
    platformSettings: { 'language.locale': 'zh-CN' },
  });
  assert.equal(platformPreference.lang, 'zh-CN');
  assert.equal(platformPreference.source, 'preference');

  const legacyPreference = runBootLocaleScript({
    explicitLocale: 'zh-CN',
    nav: { languages: ['en-US'] },
    osLocale: 'en-US',
  });
  assert.equal(legacyPreference.lang, 'zh-CN');

  // The platform value is authoritative: an unsupported stale value is
  // normalized to the application default, not silently replaced by probing.
  const stalePreference = runBootLocaleScript({
    nav: { languages: ['zh-CN'] },
    osLocale: 'zh-CN',
    platformSettings: { 'language.locale': 'de-DE' },
  });
  assert.equal(stalePreference.lang, 'en-US');
});

interface FakeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function createFakeStorage(entries: Record<string, string> = {}): FakeStorage {
  const values = new Map(Object.entries(entries));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

function withGlobalStorage<T>(storage: FakeStorage, run: () => T): T {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: storage,
  });
  try {
    return run();
  } finally {
    if (descriptor) {
      Object.defineProperty(globalThis, 'localStorage', descriptor);
    } else {
      delete (globalThis as { localStorage?: FakeStorage }).localStorage;
    }
  }
}

test('resolveAgentsInitialLocale honours persisted settings before detection', () => {
  const storage = createFakeStorage({
    [SETTINGS_KEY]: JSON.stringify({
      schemaVersion: 1,
      values: { 'language.locale': 'zh-CN' },
    }),
  });
  withGlobalStorage(storage, () => {
    assert.equal(
      resolveAgentsInitialLocale({
        navigator: { languages: ['en-US'] },
        resolveIntlLocale: () => 'en-US',
      }),
      'zh-CN',
    );
  });

  const staleStorage = createFakeStorage({
    [SETTINGS_KEY]: JSON.stringify({
      schemaVersion: 1,
      values: { 'language.locale': 'de-DE' },
    }),
  });
  withGlobalStorage(staleStorage, () => {
    assert.equal(
      resolveAgentsInitialLocale({
        navigator: { languages: ['zh-CN'] },
        resolveIntlLocale: () => 'zh-CN',
      }),
      'en-US',
    );
  });
});

test('resolveAgentsInitialLocale probes browser, then OS, then the default', () => {
  withGlobalStorage(createFakeStorage(), () => {
    // A generic English browser preference yields to the Chinese OS locale.
    assert.equal(
      resolveAgentsInitialLocale({
        navigator: { languages: ['en-US'] },
        resolveIntlLocale: () => 'zh-CN',
      }),
      'zh-CN',
    );
    // A non-English browser preference wins over an English OS locale.
    assert.equal(
      resolveAgentsInitialLocale({
        navigator: { languages: ['zh-CN'] },
        resolveIntlLocale: () => 'en-US',
      }),
      'zh-CN',
    );
    assert.equal(
      resolveAgentsInitialLocale({
        navigator: { languages: ['fr-FR'] },
        resolveIntlLocale: () => 'zh-CN',
      }),
      'zh-CN',
    );
    assert.equal(
      resolveAgentsInitialLocale({
        navigator: { languages: ['fr-FR'] },
        resolveIntlLocale: () => 'de-DE',
      }),
      'en-US',
    );
  });
});
