import assert from 'node:assert/strict';
import test from 'node:test';

import type { GenerationMediaResult } from '@sdkwork/agents-pc-core/sdk/generationsService';
import type { GenerationRecord } from '@sdkwork/agents-pc-core/sdk/generationsAppSdkClient';

import { CreativeService } from '../packages/sdkwork-agents-pc-creative/src/services/CreativeService';
import {
  formatCreativeResultExpiry,
  hasUnsavedResults,
  isSavedToAssets,
  readCreativeResultExpiresAt,
  readCreativeUnsavedResultExpiry,
  type CreativeMessage,
} from '../packages/sdkwork-agents-pc-creative/src/types';

function message(results: CreativeMessage['results']): CreativeMessage {
  return {
    id: 'm-1',
    role: 'assistant',
    generationId: 'g-1',
    stage: 'completed',
    results,
  };
}

test('reads the provider URL expiry from resourceSnapshot.expiresAt or access.expiresAt', () => {
  assert.equal(
    readCreativeResultExpiresAt({
      resourceSnapshot: { expiresAt: '2026-12-22T00:00:00Z' },
    }),
    '2026-12-22T00:00:00Z',
  );
  assert.equal(
    readCreativeResultExpiresAt({
      resourceSnapshot: { access: { expiresAt: '2026-12-22T00:00:00Z' } },
    }),
    '2026-12-22T00:00:00Z',
  );
  assert.equal(
    readCreativeResultExpiresAt({
      resourceSnapshot: { url: 'https://vendor.example/a.png' },
    }),
    undefined,
  );
  assert.equal(readCreativeResultExpiresAt(undefined), undefined);
});

test('warns about the earliest unsaved result and ignores saved results', () => {
  const now = Date.parse('2026-12-21T12:00:00Z');
  const expiring = readCreativeUnsavedResultExpiry(
    message([
      { resultId: 'r-1', kind: 'image', expiresAt: '2026-12-23T12:00:00Z' },
      { resultId: 'r-2', kind: 'image', expiresAt: '2026-12-21T13:00:00Z' },
      { resultId: 'r-3', kind: 'image', assetId: 'asset-1', expiresAt: '2026-12-21T12:01:00Z' },
    ]),
    now,
  );
  assert.deepEqual(expiring, {
    expiresAt: '2026-12-21T13:00:00Z',
    state: 'expiring',
  });

  const expired = readCreativeUnsavedResultExpiry(
    message([{ resultId: 'r-1', kind: 'video', expiresAt: '2026-12-21T11:00:00Z' }]),
    now,
  );
  assert.equal(expired?.state, 'expired');

  // Once every result has an asset, the provider URL no longer matters.
  assert.equal(
    readCreativeUnsavedResultExpiry(
      message([
        {
          resultId: 'r-1',
          kind: 'image',
          assetId: 'asset-1',
          expiresAt: '2026-12-21T11:00:00Z',
        },
      ]),
      now,
    ),
    undefined,
  );
  assert.equal(readCreativeUnsavedResultExpiry(message([]), now), undefined);
  assert.equal(
    hasUnsavedResults(message([{ resultId: 'r-1', kind: 'image', assetId: 'asset-1' }])),
    false,
  );
  assert.equal(
    isSavedToAssets(message([{ resultId: 'r-1', kind: 'image', assetId: 'asset-1' }])),
    true,
  );
});

test('formats an expiry instant and keeps unparsable input visible', () => {
  assert.equal(formatCreativeResultExpiry('not-a-date'), 'not-a-date');
  assert.ok(formatCreativeResultExpiry('2026-12-21T13:00:00Z').length > 0);
});

test('CreativeService maps the snapshot expiry onto the turn result state', async () => {
  const record: GenerationRecord = {
    id: 'g-1',
    conversationId: 'conv-expiry',
    tenantId: 'tenant-1',
    userId: 'user-1',
    modality: 'image',
    operationType: 'text_to_image',
    status: 'succeeded',
    favorite: false,
    resultCount: 1,
    createdAt: '2026-12-21T10:00:00Z',
    updatedAt: '2026-12-21T10:01:00Z',
  };
  const media: GenerationMediaResult = {
    generationResult: {
      id: 'r-1',
      generationId: 'g-1',
      resultType: 'image',
      createdAt: '2026-12-21T10:01:00Z',
      resourceSnapshot: {
        url: 'https://vendor.example/a.png',
        expiresAt: '2026-12-22T10:01:00Z',
      },
    } as unknown as GenerationMediaResult['generationResult'],
    kind: 'image',
    url: 'https://vendor.example/a.png',
  };
  const session = await CreativeService.buildConversationSession(
    {
      async mediaResultsFromRecord() {
        return [media];
      },
      async listMediaResults() {
        return [media];
      },
    },
    'conv-expiry',
    [record],
  );
  assert.ok(session);
  const assistant = session.messages.find((item) => item.role === 'assistant');
  assert.ok(assistant);
  assert.equal(assistant.results?.[0]?.expiresAt, '2026-12-22T10:01:00Z');
});
