/**
 * Locale detection contract for the H5 client (`I18N_SPEC.md` sections 2 and 7).
 *
 * Covers the OS/browser probe, the H5 default (`zh-CN`), and proves that the
 * `<html lang>` boot script in `index.html` resolves the same language as the
 * runtime for the same environment. The bootstrap wiring itself is asserted by
 * source because importing `src/bootstrap/i18n.ts` pulls the generated SDK
 * graph, which is not loadable in the unit-test process.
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

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const bootstrapI18nSource = readFileSync(
  new URL('../src/bootstrap/i18n.ts', import.meta.url),
  'utf8',
);
const STORAGE_KEY = 'sdkwork_agents_h5_locale';

const selectionConfig: LocaleSelectionConfig = {
  defaultLocale: 'zh-CN',
  supportedLocales: ['zh-CN', 'en-US'],
};

function readBootLocaleScript(): string {
  const match = /<script id="boot-locale">([\s\S]*?)<\/script>/u.exec(indexHtml);
  assert.ok(match, 'index.html must carry the <script id="boot-locale"> projection');
  return match[1] ?? '';
}

interface BootScenario {
  nav?: LocaleNavigatorLike | null;
  osLocale?: string | null;
  storedLocale?: string | null;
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
      return key === STORAGE_KEY ? (scenario.storedLocale ?? null) : null;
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

test('detects the mobile operating-system and browser families', () => {
  assert.equal(detectLocalePlatform({ userAgentData: { platform: 'Android' } }), 'android');
  assert.equal(detectLocalePlatform({ userAgentData: { platform: 'iOS' } }), 'ios');
  assert.equal(
    detectLocalePlatform({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    }),
    'android',
  );
  assert.equal(
    detectLocalePlatform({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    }),
    'ios',
  );
  assert.equal(
    detectLocalePlatform({
      platform: 'MacIntel',
      maxTouchPoints: 5,
    }),
    'ios',
  );
  assert.equal(
    detectLocalePlatform({
      platform: 'Linux x86_64',
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    }),
    'linux',
  );
  assert.equal(detectLocalePlatform({}), 'unknown');

  assert.equal(
    detectLocaleBrowser({
      userAgent:
        'Mozilla/5.0 (Linux; Android 13; SM-S918B Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36',
    }),
    'webview',
  );
  assert.equal(
    detectLocaleBrowser({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    }),
    'safari',
  );
});

test('lets the OS language override a generic English browser preference', () => {
  // Edge on a Chinese Windows profile ships `en-US,zh-CN,en,en-GB` while the
  // OS regional setting is zh-CN; the OS signal must win.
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
      navigator: { languages: ['fr-FR'] },
      resolveIntlLocale: () => 'zh-Hant-TW',
    }),
  );
  assert.equal(selection.locale, 'zh-CN');
  assert.equal(selection.source, 'operating-system-language');
});

test('defaults to zh-CN when neither signal is supported', () => {
  const selection = resolveDetectedLocale(
    selectionConfig,
    detectLocaleEnvironment({
      navigator: { languages: ['fr-FR', 'de-DE'] },
      resolveIntlLocale: () => 'de-DE',
    }),
  );
  assert.equal(selection.locale, 'zh-CN');
  assert.equal(selection.source, 'application-default');
});

test('the <html lang> boot script agrees with the runtime across environments', () => {
  const scenarios: BootScenario[] = [
    { nav: { languages: ['en-US'] }, osLocale: 'zh-CN' },
    { nav: { languages: ['en-US', 'zh-CN', 'en', 'en-GB'] }, osLocale: 'zh-CN' },
    { nav: { languages: ['zh-CN'] }, osLocale: 'en-US' },
    { nav: { languages: ['en-GB'] }, osLocale: 'zh-CN' },
    { nav: { languages: ['zh-HK'] }, osLocale: 'en-US' },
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

test('the <html lang> boot script honours the stored preference before detection', () => {
  const english = runBootLocaleScript({
    storedLocale: 'en-US',
    nav: { languages: ['zh-CN'] },
    osLocale: 'zh-CN',
  });
  assert.equal(english.lang, 'en-US');
  assert.equal(english.source, 'preference');

  const chinese = runBootLocaleScript({
    storedLocale: 'zh-CN',
    nav: { languages: ['en-US'] },
    osLocale: 'en-US',
  });
  assert.equal(chinese.lang, 'zh-CN');

  // `normalizeAgentsShellLocale` maps every non-English tag to zh-CN; the boot
  // projection must not disagree with the runtime for a stale/unknown value.
  const unsupported = runBootLocaleScript({
    storedLocale: 'de-DE',
    nav: { languages: ['en-US'] },
    osLocale: 'en-US',
  });
  assert.equal(unsupported.lang, 'zh-CN');
});

test('the H5 bootstrap injects the detected locale into every package', () => {
  assert.match(bootstrapI18nSource, /resolveAgentsH5LocaleSelection/);
  assert.match(bootstrapI18nSource, /normalizeAgentsShellLocale\(stored\)/);
  assert.match(bootstrapI18nSource, /resolveDetectedLocale/);
});
