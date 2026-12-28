/**
 * Creative "Agent 模式" — host agent runtime port.
 *
 * When a host configures an agent runner, an agent-mode submit must go to
 * that runtime (not to a generations image command) and stream its progress
 * into the creative turn: thinking → loading (text deltas / artifacts) →
 * completed, with the final media view and the composer snapshot preserved.
 *
 * Runs with `node --import tsx --test` (no browser, no network).
 */
import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import {
  configureAgentGenerationPort,
  resetAgentGenerationPort,
} from '@sdkwork/agents-pc-core/sdk/agentGenerationPort';

import { CreativeService } from '../packages/sdkwork-agents-pc-creative/src/services/CreativeService';
import type { CreativeMessage } from '../packages/sdkwork-agents-pc-creative/src/types';

after(() => resetAgentGenerationPort());

const SETTINGS = {
  agentLlmModel: 'gpt-4o',
  agentImageModels: ['gemini-3-pro-image'],
  agentVideoModels: ['viduq3-pro'],
  ratio: '16:9',
};

test('agent mode hands the submit to the configured host runtime and streams its progress', async () => {
  const updates: CreativeMessage[] = [];
  let received:
    | { prompt: string; conversationId?: string; settings: Record<string, unknown> }
    | undefined;
  configureAgentGenerationPort(async (request, onUpdate) => {
    received = request;
    onUpdate({ stage: 'loading', stageLabel: '规划中', text: 'planning...' });
    onUpdate({
      stage: 'loading',
      artifacts: [
        { kind: 'image', url: 'https://cdn.example/agent-1.png', generationId: 'g-agent-1', resultId: 'r1' },
        { kind: 'video', url: 'https://cdn.example/agent-1.mp4', generationId: 'g-agent-2', resultId: 'r2' },
      ],
    });
    return {
      stage: 'completed',
      artifacts: [
        {
          kind: 'image',
          url: 'https://cdn.example/agent-1.png',
          generationId: 'g-agent-1',
          resultId: 'r1',
          assetId: 'asset-1',
        },
        { kind: 'video', url: 'https://cdn.example/agent-1.mp4', generationId: 'g-agent-2', resultId: 'r2' },
      ],
      text: 'Done',
      modelInfo: 'gpt-4o',
    };
  });

  const final = await CreativeService.generateContent(
    'make a poster and a teaser',
    'agent',
    (message) => updates.push(message),
    undefined,
    { conversationId: 'creative-session-1', replaySettings: SETTINGS },
  );

  assert.ok(received, 'the host agent runner received the submit');
  assert.equal(received.prompt, 'make a poster and a teaser');
  assert.equal(received.conversationId, 'creative-session-1');
  assert.equal(received.settings.agentLlmModel, 'gpt-4o');
  assert.deepEqual(received.settings.agentImageModels, ['gemini-3-pro-image']);

  // Pending turn, a loading text delta, an artifacts patch, then the terminal turn.
  assert.equal(updates[0].stage, 'thinking');
  assert.equal(updates[0].mode, 'agent');
  assert.ok(updates.some((message) => message.text === 'planning...'), 'text deltas reach the card');
  assert.ok(
    updates.some((message) => message.stage === 'loading' && message.media?.length === 2),
    'streamed artifacts reach the card',
  );
  assert.equal(final.stage, 'completed');
  assert.equal(final.mode, 'agent');
  assert.equal(final.text, 'Done');
  assert.equal(final.modelInfo, 'gpt-4o');
  assert.equal(final.progress, 100);
  assert.deepEqual(final.media, [
    { kind: 'image', url: 'https://cdn.example/agent-1.png' },
    { kind: 'video', url: 'https://cdn.example/agent-1.mp4' },
  ]);
  assert.equal(final.imageUrl, 'https://cdn.example/agent-1.png');
  assert.equal(final.videoUrl, 'https://cdn.example/agent-1.mp4');
  assert.deepEqual(
    final.media?.map((item) => item.kind),
    ['image', 'video'],
    'an agent turn may mix media kinds',
  );
  assert.equal(final.generationId, 'g-agent-1', 'the turn exposes the first owning generation id');
  assert.deepEqual(final.results, [
    { resultId: 'r1', kind: 'image', generationId: 'g-agent-1', assetId: 'asset-1' },
    { resultId: 'r2', kind: 'video', generationId: 'g-agent-2' },
  ]);
  assert.deepEqual(final.settings, SETTINGS, 'the composer snapshot is kept for replay');
  assert.equal(updates[updates.length - 1], final, 'the final turn is emitted once');
});

test('agent options fields reach the runtime even without a replay snapshot', async () => {
  let receivedSettings: Record<string, unknown> | undefined;
  configureAgentGenerationPort(async (request) => {
    receivedSettings = request.settings;
    return { stage: 'completed', artifacts: [] };
  });
  const final = await CreativeService.generateContent(
    'make a poster',
    'agent',
    () => undefined,
    undefined,
    {
      agentLlmModel: 'gpt-4o',
      agentImageModels: ['gemini-3-pro-image'],
      agentVideoModels: ['viduq3-pro'],
    },
  );
  assert.deepEqual(receivedSettings, {
    agentLlmModel: 'gpt-4o',
    agentImageModels: ['gemini-3-pro-image'],
    agentVideoModels: ['viduq3-pro'],
  });
  assert.equal(final.stage, 'completed');
  assert.deepEqual(final.settings, receivedSettings);
});

test('a failed agent run ends the turn as failed with the runtime error', async () => {
  configureAgentGenerationPort(async () => ({
    stage: 'failed',
    artifacts: [],
    errorText: 'agent runtime unavailable',
  }));

  const final = await CreativeService.generateContent(
    'try again',
    'agent',
    () => undefined,
    undefined,
    { replaySettings: SETTINGS },
  );
  assert.equal(final.stage, 'failed');
  assert.equal(final.errorText, 'agent runtime unavailable');
  assert.equal(final.mode, 'agent');
  assert.equal(final.progress, 0);
});

test('a throwing agent runner rejects, like a failing generation command', async () => {
  configureAgentGenerationPort(async () => {
    throw new Error('agent runtime unavailable');
  });
  await assert.rejects(
    () => CreativeService.generateContent('fail', 'agent', () => undefined, undefined, {
      replaySettings: SETTINGS,
    }),
    /agent runtime unavailable/u,
  );
});

test('clearing the configured runner stops the branch from calling the old runtime', async () => {
  let calls = 0;
  configureAgentGenerationPort(async () => {
    calls += 1;
    return { stage: 'completed', artifacts: [] };
  });
  resetAgentGenerationPort();
  assert.equal(calls, 0);
  // With no runner the vendor-api suite pins the assisted-image fallback;
  // here the getter is what the service branches on.
  const { getAgentGenerationPort } = await import(
    '@sdkwork/agents-pc-core/sdk/agentGenerationPort'
  );
  assert.equal(getAgentGenerationPort(), null);
});

test('built-in media tool artifacts without a generation record remain saveable by URL', async () => {
  configureAgentGenerationPort(async () => ({
    stage: 'completed',
    artifacts: [{ kind: 'image', url: 'https://cdn.example/tool-artifact.png' }],
    text: 'Tool image ready.',
  }));
  const final = await CreativeService.generateContent(
    'draw a tool image',
    'agent',
    () => undefined,
    undefined,
    { conversationId: 'creative-tool-artifact' },
  );
  assert.equal(final.results?.length, 1);
  assert.match(final.results?.[0]?.resultId ?? '', /^local-image-/u);
  assert.equal(final.results?.[0]?.url, 'https://cdn.example/tool-artifact.png');

  const artifactSaves: Array<{ url: string; kind: string; title?: string }> = [];
  const saved = await CreativeService.saveToAssets(
    final,
    undefined,
    { saveToAssets: async () => { throw new Error('generations save must not be called without a record id'); } },
    {
      async saveArtifact(input) {
        artifactSaves.push(input);
        return { assetId: 'asset-tool-artifact' };
      },
    },
  );
  assert.deepEqual(artifactSaves, [{
    url: 'https://cdn.example/tool-artifact.png',
    kind: 'image',
    title: 'Tool image ready.',
  }]);
  assert.equal(saved.results?.[0]?.assetId, 'asset-tool-artifact');
});
