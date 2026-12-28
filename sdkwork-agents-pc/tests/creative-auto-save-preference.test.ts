/**
 * Auto-save-to-Drive preference contract.
 *
 * Generated media stays remote (provider URL + expiry) by default. The
 * creative workbench exposes the caller-scoped switch through the generations
 * SDK (`generations.storagePreferences.retrieve/update`); these tests pin the
 * service mapping, the toggle affordance and the bilingual copy.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { AgentsGenerationsService } from '@sdkwork/agents-pc-core/sdk/generationsService';
import type { SdkworkGenerationsAppClient } from '@sdkwork/agents-pc-core/sdk/generationsAppSdkClient';

const appRoot = new URL('../', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, appRoot), 'utf8');

function preferenceService() {
  const updates: Array<{ autoSaveToDrive: boolean }> = [];
  let enabled = false;
  const client = {
    generations: {
      storagePreferences: {
        retrieve: async () => ({ autoSaveToDrive: enabled, updatedAt: '2026-01-01T00:00:00Z' }),
        update: async (body: { autoSaveToDrive: boolean }) => {
          updates.push(body);
          enabled = body.autoSaveToDrive;
          return { autoSaveToDrive: enabled, updatedAt: '2026-01-01T00:00:01Z' };
        },
      },
    },
  } as unknown as SdkworkGenerationsAppClient;
  const service = new AgentsGenerationsService(
    async () => client,
    async () => 'https://drive.example/preview.png',
    async () => undefined,
  );
  return { service, updates };
}

test('AgentsGenerationsService reads and switches the automatic Drive sync preference', async () => {
  const { service, updates } = preferenceService();
  assert.equal(await service.getAutoSaveToDrive(), false, 'auto-save defaults off');
  assert.equal(await service.setAutoSaveToDrive(true), true);
  assert.equal(await service.getAutoSaveToDrive(), true);
  assert.equal(await service.setAutoSaveToDrive(false), false);
  assert.equal(await service.getAutoSaveToDrive(), false);
  assert.deepEqual(updates, [
    { autoSaveToDrive: true },
    { autoSaveToDrive: false },
  ]);
});

test('the toolbar renders a labelled toggle bound to the preference', () => {
  const toolbar = read(
    'packages/sdkwork-agents-pc-creative/src/components/CreativeToolbar.tsx',
  );
  assert.match(toolbar, /agents\.creative\.toolbar\.autoSaveOn/);
  assert.match(toolbar, /agents\.creative\.toolbar\.autoSaveOff/);
  assert.match(toolbar, /agents\.creative\.toolbar\.autoSaveHint/);
  assert.match(toolbar, /aria-pressed=\{autoSaveToDrive === true\}/);
  assert.match(toolbar, /onToggleAutoSave/);
  const view = read('packages/sdkwork-agents-pc-creative/src/CreativeView.tsx');
  assert.match(view, /CreativeService\.getAutoSaveToDrive\(\)/);
  assert.match(view, /CreativeService\.setAutoSaveToDrive\(/);
});

test('the auto-save copy exists in both authored locales', () => {
  const keys = [
    'agents.creative.toolbar.autoSaveOn',
    'agents.creative.toolbar.autoSaveOff',
    'agents.creative.toolbar.autoSaveHint',
    'agents.creative.toolbar.autoSaveOnToast',
    'agents.creative.toolbar.autoSaveOffToast',
    'agents.creative.toolbar.autoSaveFailed',
  ];
  const zh = read('packages/sdkwork-agents-pc-creative/src/i18n/zh-CN/agents/creative/media.ts');
  const en = read('packages/sdkwork-agents-pc-creative/src/i18n/en-US/agents/creative/media.ts');
  for (const key of keys) {
    assert.ok(zh.includes(`"${key}"`), `zh-CN is missing ${key}`);
    assert.ok(en.includes(`"${key}"`), `en-US is missing ${key}`);
  }
  assert.match(en, /Auto-save to Drive/);
  assert.match(zh, /自动保存到网盘/);
});
