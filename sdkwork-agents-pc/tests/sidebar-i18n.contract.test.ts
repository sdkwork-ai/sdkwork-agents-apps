/**
 * Sidebar i18n contract.
 *
 * The workbench rail and the chat sidebar are the most visible shell surfaces;
 * a missing key there renders a raw key or falls back to Chinese while the rest
 * of the page is English. This test pins the contract statically:
 *
 * 1. every key the sidebar cluster references exists in both authored locales;
 * 2. a key whose zh-CN copy is Chinese has a different, non-Chinese en-US copy;
 * 3. the global rail labels stay wired to the `common` catalog instead of
 *    drifting back to hard-coded copy.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const appRoot = new URL('../', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, appRoot), 'utf8');

const catalogRoot = 'packages/sdkwork-agents-pc-commons/src/i18n';
const sidebarSources = [
  'src/components/GlobalSidebar.tsx',
  'packages/sdkwork-agents-pc-chat/src/components/Sidebar.tsx',
  'packages/sdkwork-agents-pc-chat/src/components/SidebarProjectsSection.tsx',
  'packages/sdkwork-agents-pc-chat/src/components/SidebarProjectContextMenu.tsx',
  'packages/sdkwork-agents-pc-chat/src/components/SidebarSessionContextMenu.tsx',
  'packages/sdkwork-agents-pc-chat/src/components/SidebarSessionItem.tsx',
];

type Messages = Record<string, string>;

function flatten(value: unknown, prefix = '', output: Messages = {}): Messages {
  if (!value || typeof value !== 'object') {
    return output;
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (entry && typeof entry === 'object') {
      flatten(entry, path, output);
    } else if (typeof entry === 'string') {
      output[path] = entry;
    }
  }
  return output;
}

function catalogs(locale: 'en-US' | 'zh-CN'): Messages {
  return {
    ...flatten(JSON.parse(read(`${catalogRoot}/${locale}/agents/workbench/chat.json`))),
    ...flatten(JSON.parse(read(`${catalogRoot}/${locale}/agents/workbench/shell.json`))),
  };
}

const en = catalogs('en-US');
const zh = catalogs('zh-CN');
const hasCjk = (value: string): boolean => /[\u3400-\u9fff]/u.test(value);

function referencedKeys(): Set<string> {
  const keys = new Set<string>();
  for (const file of sidebarSources) {
    const source = read(file);
    for (const match of source.matchAll(/(?:tCommon|t)\(\s*["']([^"']+)["']/gu)) {
      keys.add(match[1]);
    }
  }
  return keys;
}

test('every sidebar key exists in both authored locales', () => {
  const missing: string[] = [];
  for (const key of referencedKeys()) {
    if (!(key in en)) missing.push(`en-US:${key}`);
    if (!(key in zh)) missing.push(`zh-CN:${key}`);
  }
  assert.deepEqual(missing, []);
});

test('localized sidebar copy differs between en-US and zh-CN', () => {
  const untranslated: string[] = [];
  for (const key of referencedKeys()) {
    if (!hasCjk(zh[key] ?? '')) {
      continue;
    }
    // A Chinese source string must never be the English rendering: that is the
    // symptom of a copy-pasted catalog. Brand names without Chinese are skipped.
    if (!en[key] || hasCjk(en[key]) || en[key] === zh[key]) {
      untranslated.push(key);
    }
  }
  assert.deepEqual(untranslated, []);
});

test('global rail labels are wired to the common catalog', () => {
  const source = read('src/components/GlobalSidebar.tsx');
  assert.match(source, /useTranslation\('common'\)/u);
  assert.match(source, /railLabel\(labelKey\)/u);
  for (const key of [
    'navChat',
    'navInspiration',
    'navCreative',
    'navAssets',
    'navDiscover',
    'navCanvas',
    'navAgents',
    'navMembership',
    'settingsLabel',
    'navWorkspace',
  ]) {
    assert.ok(key in en, `${key} missing from en-US shell catalog`);
    assert.ok(key in zh, `${key} missing from zh-CN shell catalog`);
  }
});

test('global rail keeps a local fallback for hosts without the common catalog', () => {
  const source = read('src/components/GlobalSidebar.tsx');
  assert.match(source, /translateAgentsPcText\(RAIL_COPY/u);
  for (const key of ['navChat', 'navMembership', 'settingsLabel']) {
    assert.match(source, new RegExp(`${key}:`, 'u'), `${key} missing from the rail fallback`);
  }
});

test('icon-only sidebar controls carry a localized accessible name', () => {
  assert.match(
    read('packages/sdkwork-agents-pc-chat/src/components/SidebarProjectsSection.tsx'),
    /aria-label=\{t\("sidebarProjects\.newProject"\)\}/u,
  );
  assert.match(
    read('packages/sdkwork-agents-pc-chat/src/components/SidebarSessionItem.tsx'),
    /aria-label=\{t\('sessionItem\.moreActions'\)\}/u,
  );
});
