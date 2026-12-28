import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import type {
  FeedItem,
  SdkworkFeedsClient,
} from '@sdkwork/agents-pc-core/sdk/feedsOpenSdkClient';
import {
  configureFeedsOpenSdkClientProvider,
  resetFeedsOpenSdkClient,
} from '@sdkwork/agents-pc-core/sdk/feedsOpenSdkClient';
import {
  configureGenerationsAppSdkClientProvider,
  resetGenerationsAppSdkClient,
  type GenerationRecord,
  type SdkworkGenerationsAppClient,
} from '@sdkwork/agents-pc-core/sdk/generationsAppSdkClient';
import {
  configureSkillsAppSdkClientProvider,
  resetSkillsAppSdkClient,
  type SdkworkSkillsAppClient,
} from '@sdkwork/agents-pc-core/sdk/skillsAppSdkClient';
import {
  configureAssetsAppSdkClientProvider,
  configureDriveAppSdkClientProvider,
  resetAssetsAppSdkClient,
  resetDriveAppSdkClient,
  type SdkworkAgentsAssetsAppClient,
  type SdkworkAgentsDriveAppClient,
} from '@sdkwork/agents-pc-core/sdk';
import {
  applyAppSdkSessionTokens,
  clearAppSdkSessionTokens,
} from '@sdkwork/agents-pc-core/session';
import { AgentsGenerationsService } from '@sdkwork/agents-pc-core/sdk/generationsService';

import { AssetsService } from '../packages/sdkwork-agents-pc-assets/src/services/AssetsService';
import { CanvasService } from '../packages/sdkwork-agents-pc-canvas/src/services/CanvasService';
import { CreativeService } from '../packages/sdkwork-agents-pc-creative/src/services/CreativeService';
import { InspirationService } from '../packages/sdkwork-agents-pc-inspiration/src/services/InspirationService';

function record(id: string, modality: 'image' | 'video'): GenerationRecord {
  return {
    id,
    tenantId: '100001',
    userId: '9001',
    modality,
    operationType: modality === 'video' ? 'text_to_video' : 'text_to_image',
    promptPreview: `${modality} prompt`,
    sourceProvider: 'sdkwork-test-provider',
    status: 'succeeded',
    resultCount: 1,
    createdAt: '2026-07-30T00:00:00Z',
    updatedAt: '2026-07-30T00:00:01Z',
  };
}

function resultPage(generationId: string) {
  return {
    items: [{
      id: `${generationId}-result`,
      generationId,
      resultType: generationId.includes('video') ? 'video' : 'image',
      resourceSnapshot: {
        kind: generationId.includes('video') ? 'video' : 'image',
        url: `https://media.example.test/${generationId}`,
      },
      createdAt: '2026-07-30T00:00:01Z',
    }],
    pageInfo: { mode: 'cursor', hasMore: false },
  };
}

function createGenerationsClient(calls: string[]): SdkworkGenerationsAppClient {
  return {
    generations: {
      images: {
        textToImage: async (_body: unknown, params: unknown) => {
          calls.push(`images.textToImage:${JSON.stringify({ _body, params })}`);
          return record('image-generation', 'image');
        },
      },
      videos: {
        textToVideo: async () => {
          calls.push('videos.textToVideo');
          return record('video-generation', 'video');
        },
      },
      retrieve: async (generationId: string) => record(
        generationId,
        generationId.includes('video') ? 'video' : 'image',
      ),
      list: async () => ({
        items: [record('image-generation', 'image')],
        pageInfo: { mode: 'cursor', hasMore: false },
      }),
      results: {
        list: async (generationId: string) => resultPage(generationId),
      },
    },
  } as unknown as SdkworkGenerationsAppClient;
}

function installSession(): void {
  applyAppSdkSessionTokens({
    accessToken: 'test-access-token',
    authToken: 'test-auth-token',
    context: {
      appId: 'sdkwork-agents',
      tenantId: '100001',
      userId: '9001',
    },
  });
}

test('Creative and Canvas use Generations SDK operations and stable UI message ids', async () => {
  const calls: string[] = [];
  installSession();
  configureGenerationsAppSdkClientProvider(() => createGenerationsClient(calls));
  try {
    const updates: string[] = [];
    const creative = await CreativeService.generateContent('生成图片', 'image', (message) => {
      updates.push(message.id);
    });
    assert.equal(new Set(updates).size, 1);
    assert.equal(creative.imageUrl, 'https://media.example.test/image-generation');

    const imageUrl = await CanvasService.generateImage('画布图片', '16:9', () => undefined);
    const videoUrl = await CanvasService.generateVideo('画布视频', () => undefined);
    assert.equal(imageUrl, 'https://media.example.test/image-generation');
    assert.equal(videoUrl, 'https://media.example.test/video-generation');
    // The stub logs the operation marker plus the captured body/params so the
    // contract can also pin the idempotency key riding along.
    assert.match(calls[0] ?? '', /^images\.textToImage:/);
    assert.match(calls[1] ?? '', /^images\.textToImage:/);
    assert.equal(calls[2], 'videos.textToVideo');

    // Command options ride along: the view builds generationConfig and
    // reference entries; the service merges the catalog vendor code on top.
    const bodies: Array<Record<string, unknown>> = [];
    const capturingClient = {
      generations: {
        images: {
          textToImage: async (body: Record<string, unknown>) => {
            bodies.push(body);
            return record('image-generation', 'image');
          },
        },
        retrieve: async (generationId: string) => record(generationId, 'image'),
        results: { list: async (generationId: string) => resultPage(generationId) },
      },
    } as unknown as SdkworkGenerationsAppClient;
    configureGenerationsAppSdkClientProvider(() => capturingClient);
    await CreativeService.generateContent('生成图片', 'image', () => undefined, undefined, {
      commandParameters: {
        generationConfig: { aspectRatio: '16:9', imageCount: 2 },
        referenceImages: [{ url: 'https://media.example.test/ref.png', assetId: 'node-1' }],
      },
      commandInputAssetIds: ['node-1'],
    });
    assert.deepEqual(bodies[0]?.parameters, {
      generationConfig: { aspectRatio: '16:9', imageCount: 2 },
      referenceImages: [{ url: 'https://media.example.test/ref.png', assetId: 'node-1' }],
    });
    assert.deepEqual(bodies[0]?.inputAssetIds, ['node-1']);
  } finally {
    resetGenerationsAppSdkClient();
    clearAppSdkSessionTokens();
  }
});

test('Assets maps the assets SDK catalog records without local mock media', async () => {
  const client = {
    assets: {
      list: async () => ({
          items: [{
            assetId: 'asset-1',
            assetKind: 'image',
            title: '生成图片',
            description: '来自 Drive 的图片',
            sourceDomain: 'generations',
            driveSpaceId: 'space-1',
            driveNodeId: 'node-1',
            driveUri: 'drive://spaces/space-1/nodes/node-1',
            resourceSnapshot: {
              kind: 'image',
              url: 'https://media.example.test/asset-1',
              width: 1024,
              height: 1024,
            },
            createdAt: '2026-07-30T10:00:00Z',
            updatedAt: '2026-07-30T10:00:00Z',
          }],
          pageInfo: { mode: 'offset', page: 1, pageSize: 200, hasMore: false },
      }),
    },
  } as unknown as SdkworkAgentsAssetsAppClient;
  configureAssetsAppSdkClientProvider(() => client);
  try {
    const groups = await AssetsService.getAssetGroups();
    assert.equal(groups.length, 1);
    assert.equal(groups[0].items[0].imageUrl, 'https://media.example.test/asset-1');
    assert.equal(groups[0].items[0].type, 'image');
  } finally {
    resetAssetsAppSdkClient();
  }
});

test('Inspiration maps feeds streams and Skills marketplace SDK pages', async () => {
  const streamListCalls: Array<{ streamKey?: string; pageSize?: number; q?: string }> = [];
  const feedsClient = {
    feeds: {
      streams: {
        items: {
          list: async (streamKey: string, params: { pageSize?: number; q?: string } = {}) => {
            streamListCalls.push({ streamKey, ...params });
            const common: FeedItem = {
              id: '',
              tenantId: '100001',
              streamId: 'stream-1',
              streamKey,
              sourceType: 'community.entry',
              sourceId: '',
              title: '',
              author: { id: 'official', name: '官方团队', avatarUrl: 'https://media.example.test/avatar.jpg' },
              isPinned: false,
              status: 'active',
              publishedAt: '2026-08-01T00:00:00Z',
              createdAt: '2026-08-01T00:00:00Z',
              updatedAt: '2026-08-01T00:00:00Z',
            };
            if (streamKey === 'agents-inspiration-discover') {
              return {
                items: [{
                  ...common,
                  id: 'discover-1',
                  sourceId: 'discover-1',
                  title: '发现作品',
                  excerpt: '发现简介',
                  coverUrl: 'https://media.example.test/discover.jpg',
                  reactionCount: 12,
                  payload: {
                    src: 'https://media.example.test/discover.jpg',
                    prompt: 'discover prompt',
                    isBanner: true,
                  },
                }],
                pageInfo: { mode: 'cursor', pageSize: 20, hasMore: false },
              };
            }
            if (streamKey === 'agents-inspiration-short-video') {
              return {
                items: [{
                  ...common,
                  id: 'video-1',
                  sourceId: 'video-1',
                  title: '短片作品',
                  excerpt: '短片简介',
                  coverUrl: 'https://media.example.test/video.jpg',
                  reactionCount: 12,
                  payload: {
                    cover: 'https://media.example.test/video.jpg',
                    videoUrl: 'https://media.example.test/video.mp4',
                    duration: '00:30',
                  },
                }],
                pageInfo: { mode: 'cursor', pageSize: 20, hasMore: false },
              };
            }
            return {
              items: [{
                ...common,
                id: 'activity-1',
                sourceId: 'activity-1',
                title: '创作活动',
                excerpt: '活动简介',
                coverUrl: 'https://media.example.test/activity.jpg',
                reactionCount: 12,
                payload: {
                  cover: 'https://media.example.test/activity.jpg',
                  banner: 'https://media.example.test/activity-banner.jpg',
                  status: '征集中',
                  tag: '官方活动',
                  background: '活动背景',
                  timeRange: '2026-07-01 - 2026-08-01',
                  works: [],
                },
              }],
              pageInfo: { mode: 'cursor', pageSize: 20, hasMore: false },
            };
          },
        },
      },
    },
  } as unknown as SdkworkFeedsClient;
  const skillsClient = {
    skills: {
      marketplace: {
        list: async () => ({
          items: [{
            id: 'skill-1',
            name: '分镜技能',
            summary: '生成分镜方案',
            organizationId: '0',
            categories: ['video-production'],
            tags: ['author:SDKWork'],
            installCount: '21',
          }],
          pageInfo: { mode: 'offset', page: 1, pageSize: 100, hasMore: false },
        }),
      },
      skillCategories: {
        list: async () => ({
          items: [{ code: 'video-production', name: '短剧影视' }],
          pageInfo: { mode: 'offset', page: 1, pageSize: 100, hasMore: false },
        }),
      },
    },
  } as unknown as SdkworkSkillsAppClient;
  configureFeedsOpenSdkClientProvider(() => feedsClient);
  configureSkillsAppSdkClientProvider(() => skillsClient);
  try {
    const [discover, videos, activities, skills] = await Promise.all([
      InspirationService.getDiscoverData(),
      InspirationService.getShortVideos(),
      InspirationService.getActivities(),
      InspirationService.getSkills(),
    ]);
    assert.equal(discover.banner.src, 'https://media.example.test/discover.jpg');
    assert.equal(videos[0].videoUrl, 'https://media.example.test/video.mp4');
    assert.equal(activities[0].title, '创作活动');
    assert.equal(skills[0].category, '短剧影视');
    assert.equal(skills[0].items[0].author, 'SDKWork');
    assert.equal(streamListCalls.length, 3);
    assert.ok(streamListCalls.every((call) => call.pageSize === 20));
  } finally {
    resetFeedsOpenSdkClient();
    resetSkillsAppSdkClient();
  }
});

test('active PC remote services contain no raw HTTP, manual auth, or fake media providers', () => {
  const sources = [
    '../packages/sdkwork-agents-pc-assets/src/services/AssetsService.ts',
    '../packages/sdkwork-agents-pc-canvas/src/services/CanvasService.ts',
    '../packages/sdkwork-agents-pc-creative/src/services/CreativeService.ts',
    '../packages/sdkwork-agents-pc-inspiration/src/services/InspirationService.ts',
    '../packages/sdkwork-agents-pc-core/src/sdk/generationsService.ts',
  ].map((path) => readFileSync(new URL(path, import.meta.url), 'utf8')).join('\n');

  assert.doesNotMatch(sources, /\bfetch\s*\(|axios|XMLHttpRequest/);
  assert.doesNotMatch(sources, /Authorization|Access-Token/);
  assert.doesNotMatch(sources, /MOCK_|picsum|unsplash|mixkit/i);
});

test('AgentsGenerationsService.saveToAssets rides the SDK save_to_assets operation with an idempotency key', async () => {
  const calls: unknown[] = [];
  const saveClient = {
    generations: {
      results: {
        saveToAssets: async (
          generationId: string,
          resultId: string,
          body: Record<string, unknown>,
          params: { idempotencyKey: string },
        ) => {
          calls.push({ generationId, resultId, body, params });
          return { id: resultId, generationId, resultType: 'image', assetId: 'asset-1', createdAt: '2026-11-25T00:00:00Z' };
        },
      },
    },
  } as unknown as SdkworkGenerationsAppClient;
  const service = new AgentsGenerationsService(async () => saveClient);

  const saved = await service.saveToAssets({
    generationId: ' generation-1 ',
    resultId: 'result-1',
    title: ' 一只猫 ',
    tags: ['creative'],
    collectionId: '  ',
  });

  assert.equal(saved.assetId, 'asset-1');
  assert.equal(calls.length, 1);
  const [call] = calls as Array<{
    generationId: string;
    resultId: string;
    body: Record<string, unknown>;
    params: { idempotencyKey: string };
  }>;
  // Ids and copy are trimmed; a blank collection id never reaches the wire;
  // the contract's required Idempotency-Key is minted per call.
  assert.equal(call.generationId, 'generation-1');
  assert.equal(call.resultId, 'result-1');
  assert.deepEqual(call.body, { title: '一只猫', tags: ['creative'] });
  assert.match(call.params.idempotencyKey, /^agents-generation-save-/u);

  await assert.rejects(
    () => service.saveToAssets({ generationId: 'generation-1', resultId: '   ' }),
    /result id/u,
  );
  assert.equal(calls.length, 1, 'a blank id is rejected before any request');
});

test('AgentsGenerationsService follows the SDK cursor pageInfo for records and results', async () => {
  const listCalls: Array<Record<string, unknown> | undefined> = [];
  const resultCalls: Array<Record<string, unknown> | undefined> = [];
  const client = {
    generations: {
      list: async (params?: Record<string, unknown>) => {
        listCalls.push(params);
        return {
          items: [record('generation-1', 'image')],
          pageInfo: {
            mode: 'cursor',
            nextCursor: params?.cursor ? null : 'cursor-page-2',
            hasMore: !params?.cursor,
          },
        };
      },
      results: {
        list: async (_generationId: string, params?: Record<string, unknown>) => {
          resultCalls.push(params);
          return {
            items: resultPage('generation-1').items,
            pageInfo: {
              mode: 'cursor',
              nextCursor: params?.cursor ? null : 'results-cursor-page-2',
              hasMore: !params?.cursor,
            },
          };
        },
      },
    },
  } as unknown as SdkworkGenerationsAppClient;
  const service = new AgentsGenerationsService(async () => client);

  const firstRecords = await service.listRecords({ conversationId: 'conv-1' });
  assert.equal(firstRecords.nextCursor, 'cursor-page-2');
  const secondRecords = await service.listRecords({
    conversationId: 'conv-1',
    cursor: 'cursor-page-2',
  });
  assert.equal(secondRecords.nextCursor, undefined);
  assert.equal(listCalls[1]?.cursor, 'cursor-page-2');
  assert.equal(listCalls[1]?.conversationId, 'conv-1');

  const firstResults = await service.listResults('generation-1');
  assert.equal(firstResults.nextCursor, 'results-cursor-page-2');
  assert.equal(resultCalls.length, 1);
  assert.equal(resultCalls[0]?.pageSize, 50);
});

test('AgentsGenerationsService maps hydrated list results without per-record requests', async () => {
  let listCalls = 0;
  const client = {
    generations: {
      results: {
        list: async () => {
          listCalls += 1;
          throw new Error('a hydrated record must not fetch its results again');
        },
      },
    },
  } as unknown as SdkworkGenerationsAppClient;
  const service = new AgentsGenerationsService(async () => client);
  const media = await service.mediaResultsFromRecord({
    results: [{
      id: 'result-1',
      generationId: 'generation-1',
      resultType: 'music',
      createdAt: '2026-12-20T00:00:00Z',
      resourceSnapshot: { url: 'https://cdn.example/track.mp3' },
    }],
  });
  assert.equal(listCalls, 0);
  assert.deepEqual(
    media.map((item) => [item.kind, item.url]),
    [['audio', 'https://cdn.example/track.mp3']],
  );
});

test('AgentsGenerationsService dispatches pricing and commands without a locally projected tenant', async () => {
  const calls: Array<{ operation: string; payload: unknown }> = [];
  const client = {
    generations: {
      pricing: {
        estimate: async (request: Record<string, unknown>) => {
          calls.push({ operation: 'pricing.estimate', payload: request });
          return {
            priced: true,
            pointsTotal: '36',
            pointsMicros: 36_000_000,
            lines: [],
            quotedAt: '2026-12-11T00:00:00Z',
          };
        },
      },
      images: {
        textToImage: async (body: Record<string, unknown>) => {
          calls.push({ operation: 'images.textToImage', payload: body });
          return { generation: record('image-generation', 'image') };
        },
      },
    },
  } as unknown as SdkworkGenerationsAppClient;
  const service = new AgentsGenerationsService(async () => client);

  // Two host shapes reach this service: an embedding host that keeps the
  // session on its own surface (no agents session at all, as the Cloud Router
  // portal does) and an agents session whose tokens carry no decodable tenant
  // claim. Neither may turn into a pre-dispatch throw: API_SPEC §10 requires
  // the client to send its credential and let the server resolve scope.
  clearAppSdkSessionTokens();
  try {
    const withoutSession = await service.estimateCredits({
      modality: 'image',
      model: 'dall-e-3',
      prompt: '一只猫',
    });
    assert.equal(withoutSession.pointsTotal, '36');

    applyAppSdkSessionTokens({
      accessToken: 'opaque-access-token',
      authToken: 'opaque-auth-token',
    });
    await service.create({ modality: 'image', prompt: '一只猫' });
  } finally {
    clearAppSdkSessionTokens();
  }

  assert.deepEqual(calls.map((call) => call.operation), [
    'pricing.estimate',
    'images.textToImage',
  ]);
  // Credentials select the tenant; the wire bodies stay free of a second,
  // client-side tenant authority.
  for (const call of calls) {
    const payload = call.payload as Record<string, unknown>;
    assert.deepEqual(
      Object.keys(payload).filter((key) => /tenant|organization/iu.test(key)),
      [],
    );
  }
});
