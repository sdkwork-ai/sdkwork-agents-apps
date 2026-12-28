import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildDefaultAgentTurnContent,
  extractDefaultAgentArtifacts,
} from '../packages/sdkwork-agents-pc-agents/src/services/defaultAgentGenerationRunner';

test('default agent turn content carries prompt, model preferences, settings and references', () => {
  const content = buildDefaultAgentTurnContent('make a launch poster', {
    agentImageModels: ['gemini-3-pro-image'],
    agentVideoModels: ['viduq3-pro'],
    ratio: '16:9',
    resolution: '1080p',
    duration: 8,
    count: 2,
    referenceAssets: [{
      kind: 'image',
      role: 'first_frame',
      name: 'first.png',
      resource: { url: 'https://cdn.example/first.png' },
    }],
    mediaResources: [{
      kind: 'image',
      url: 'https://cdn.example/first.png',
    }],
  });
  assert.match(content, /^make a launch poster/u);
  assert.match(content, /Preferred image generation models: gemini-3-pro-image/u);
  assert.match(content, /Preferred video generation models: viduq3-pro/u);
  assert.match(content, /ratio=16:9/u);
  assert.match(content, /duration=8/u);
  assert.match(content, /- Reference first_frame\/image "first\.png": https:\/\/cdn\.example\/first\.png/u);
  assert.equal(content.match(/first\.png/u)?.length, 1, 'duplicate reference URLs are emitted once');
});

test('default agent artifact extraction keeps generation, result and asset identities', () => {
  const artifacts = extractDefaultAgentArtifacts(
    'mcp__generations__image.create',
    JSON.stringify({
      generation: { id: 'gen-1', modality: 'image' },
      results: [
        {
          id: 'result-1',
          resultType: 'image',
          assetId: 'asset-1',
          resourceSnapshot: { url: 'https://cdn.example/a.png' },
        },
      ],
    }),
  );
  assert.deepEqual(artifacts, [{
    kind: 'image',
    url: 'https://cdn.example/a.png',
    generationId: 'gen-1',
    resultId: 'result-1',
    assetId: 'asset-1',
  }]);
});

test('default agent artifact extraction handles built-in media tool shapes', () => {
  assert.deepEqual(
    extractDefaultAgentArtifacts('image.generations.create', JSON.stringify({
      images: [{ kind: 'image', url: 'https://cdn.example/img.png' }],
    })),
    [{ kind: 'image', url: 'https://cdn.example/img.png' }],
  );
  assert.deepEqual(
    extractDefaultAgentArtifacts('music.generations.list', JSON.stringify({
      tracks: [{ kind: 'music', url: 'https://cdn.example/track.mp3' }],
    })),
    [{ kind: 'audio', url: 'https://cdn.example/track.mp3' }],
  );
});
