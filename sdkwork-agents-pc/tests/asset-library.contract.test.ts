import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { ASSETS_TABS, LIBRARY_TABS, THREE_VIEW_ROLES } from '../packages/sdkwork-agents-pc-assets/src/types.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(__dirname, '../packages/sdkwork-agents-pc-assets/src');

function read(relativePath: string): string {
  return fs.readFileSync(path.join(packageRoot, relativePath), 'utf8');
}

function listSources(root: string): string[] {
  const files: string[] = [];
  const stack = [root];
  while (stack.length > 0) {
    const current = stack.pop() as string;
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (/\.tsx?$/u.test(entry.name)) files.push(full);
    }
  }
  return files;
}

test('asset libraries follow the documented tab order', () => {
  assert.deepEqual(
    ASSETS_TABS.map((tab) => tab.id),
    ['history', 'voice', 'character', 'prop', 'scene', 'subject', 'canvas'],
  );
  assert.deepEqual(
    ASSETS_TABS.slice(0, 5).map((tab) => tab.label),
    ['生成历史', '我的发音人', '我的角色', '道具', '场景'],
  );
  assert.deepEqual([...LIBRARY_TABS], ['voice', 'character', 'prop', 'scene']);
  assert.deepEqual([...THREE_VIEW_ROLES], [
    'three_view_front',
    'three_view_side',
    'three_view_back',
  ]);
});

test('library sources never fabricate a media URL', () => {
  for (const file of listSources(packageRoot)) {
    const source = fs.readFileSync(file, 'utf8');
    assert.ok(!source.includes('URL.createObjectURL'), `${file} creates an object URL`);
    assert.ok(!/\bblob:/u.test(source), `${file} references a blob URL`);
    assert.ok(!/data:audio/u.test(source), `${file} inlines base64 audio`);
  }
});

test('library reads and writes ride the composed catalog and Drive SDKs', () => {
  const libraryService = read('services/LibraryService.ts');
  assert.match(libraryService, /getAssetsAppSdkClientWithSession/u);
  assert.match(libraryService, /assets\.list\(/u);
  assert.match(libraryService, /assetType,/u);
  assert.match(libraryService, /assets\.create\(/u);
  assert.match(libraryService, /assets\.update\(/u);
  assert.match(libraryService, /agentsDriveUploadService\.upload\(/u);
  assert.match(libraryService, /purpose: 'agent-creative-image'/u);
  assert.match(libraryService, /resolvePreviewUrl/u);
});

test('generation history requests the media library only', () => {
  const assetsService = read('services/AssetsService.ts');
  assert.match(assetsService, /assetType: 'media'/u);
});

test('speaker clone sends Drive samples and accepted consent', () => {
  const speakerService = read('services/SpeakerLibraryService.ts');
  assert.match(speakerService, /purpose: 'agent-creative-audio'/u);
  assert.match(speakerService, /kind: 'cloned'/u);
  assert.match(speakerService, /samples: \[sample\]/u);
  assert.match(speakerService, /consent: \{/u);
  assert.match(speakerService, /accepted: input\.consent\.accepted/u);
  assert.match(speakerService, /voiceProfileId: profileId/u);
  assert.match(speakerService, /voiceProfiles\.retrieve\(/u);
});

test('speaker clone dialog offers recording and local upload and collects consent', () => {
  const dialog = read('components/voice/CloneVoiceDialog.tsx');
  assert.match(dialog, /MediaRecorder/u);
  assert.match(dialog, /getUserMedia/u);
  assert.match(dialog, /type="file" accept="audio\/\*"/u);
  assert.match(dialog, /speakerConsentStatement\(\)/u);
  assert.match(dialog, /consentAccepted/u);
});

test('children libraries render distinct loading, error, and empty states', () => {
  const states = read('components/library/LibraryStates.tsx');
  assert.match(states, /LibraryLoadingState/u);
  assert.match(states, /LibraryErrorState/u);
  assert.match(states, /LibraryEmptyState/u);
  const libraryView = read('views/LibraryView.tsx');
  assert.match(libraryView, /LibraryErrorState/u);
  assert.match(libraryView, /onRetry/u);
  const speakerView = read('views/SpeakerLibraryView.tsx');
  assert.match(speakerView, /LibraryErrorState/u);
  assert.match(speakerView, /cloneMode/u);
});

test('library controls live in one header toolbar', () => {
  const header = read('components/AssetsHeader.tsx');
  assert.match(header, /type="search"/u);
  assert.match(header, /formatAssetsCount/u);
  assert.match(header, /action\.onClick/u);
  // Refresh sits between the count and the create action, so the action is the
  // rightmost control and the filter is its left neighbor.
  assert.ok(
    header.indexOf('onRefresh') < header.indexOf('action.onClick'),
    'the create action renders after refresh',
  );

  const view = read('AssetsView.tsx');
  assert.match(view, /onCountChange/u);
  assert.match(view, /CloneVoiceDialog/u);
  assert.match(view, /EntityEditorDialog/u);

  for (const path of ['views/LibraryView.tsx', 'views/SpeakerLibraryView.tsx']) {
    assert.doesNotMatch(read(path), /<h2/u, `${path} renders its own heading`);
  }
});
