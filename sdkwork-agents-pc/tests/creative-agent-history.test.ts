import assert from 'node:assert/strict';
import test from 'node:test';

import {
  configureCreativeAgentHistoryPort,
  resetCreativeAgentHistoryPort,
} from '@sdkwork/agents-pc-core/sdk/creativeAgentHistoryPort';
import {
  configureAgentsAppSdkClientProvider,
  resetAgentsAppSdkClient,
  type SdkworkAgentsAppClient,
} from '@sdkwork/agents-pc-core/sdk/agentsAppSdkClient';
import {
  configureGenerationsAppSdkClientProvider,
  resetGenerationsAppSdkClient,
  type SdkworkGenerationsAppClient,
} from '@sdkwork/agents-pc-core/sdk/generationsAppSdkClient';

import { CreativeService } from '../packages/sdkwork-agents-pc-creative/src/services/CreativeService';
import { createDefaultAgentHistoryPort } from '../packages/sdkwork-agents-pc-agents/src/services/creativeAgentHistory';

function installLocalStorage(): () => void {
  const previous = (globalThis as { localStorage?: unknown }).localStorage;
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); },
  };
  return () => {
    (globalThis as { localStorage?: unknown }).localStorage = previous;
  };
}

function installEmptyGenerationsClient(): () => void {
  const client = {
    generations: {
      list: async () => ({ items: [], pageInfo: { hasMore: false, nextCursor: null } }),
    },
  } as unknown as SdkworkGenerationsAppClient;
  configureGenerationsAppSdkClientProvider(() => client);
  return resetGenerationsAppSdkClient;
}

test('sidebar lists server-side Agent conversations and selected turns merge into the transcript', async () => {
  const restoreStorage = installLocalStorage();
  const restoreGenerations = installEmptyGenerationsClient();
  try {
    configureCreativeAgentHistoryPort({
      async listSessions() {
        return [{
          sessionId: 'session.remote1',
          conversationId: 'conv-remote',
          title: '??????',
          updatedAt: '2026-12-21T10:00:00Z',
        }];
      },
      async loadTurns() {
        return [
          {
            prompt: 'make a launch poster',
            createdAt: '2026-12-21T09:00:00Z',
            text: 'Here is your poster.',
            artifacts: [{
              kind: 'image',
              url: 'https://cdn.example/remote.png',
              generationId: 'gen-remote',
              resultId: 'res-remote',
              assetId: 'asset-remote',
            }],
          },
          {
            prompt: 'make a shorter version',
            createdAt: '2026-12-21T09:30:00Z',
            text: 'Shortened.',
            artifacts: [{
              kind: 'image',
              url: 'https://cdn.example/remote-2.png',
              generationId: 'gen-remote-2',
              resultId: 'res-remote-2',
            }],
          },
        ];
      },
    });

    const sessions = await CreativeService.getSessions();
    const serverSession = sessions.find((session) => session.id === 'conv-remote');
    assert.ok(serverSession, 'server Agent conversation appears in the creative sidebar');
    assert.equal(serverSession.agentSessionId, 'session.remote1');
    assert.equal(serverSession.agentHistoryPending, true);
    assert.equal(serverSession.title, '??????');

    const loaded = await CreativeService.loadSession('conv-remote', {
      agentSessionId: serverSession.agentSessionId,
      title: serverSession.title,
    });
    assert.ok(loaded);
    assert.equal(loaded.agentHistoryPending, false);
    assert.equal(loaded.agentSessionId, 'session.remote1');
    assert.deepEqual(
      loaded.messages.map((message) => [message.role, message.text]),
      [
        ['user', 'make a launch poster'],
        ['assistant', 'Here is your poster.'],
        ['user', 'make a shorter version'],
        ['assistant', 'Shortened.'],
      ],
    );
    const assistant = loaded.messages[1];
    assert.equal(assistant.imageUrl, 'https://cdn.example/remote.png');
    assert.deepEqual(assistant.results, [{
      resultId: 'res-remote',
      kind: 'image',
      generationId: 'gen-remote',
      assetId: 'asset-remote',
    }]);
  } finally {
    resetCreativeAgentHistoryPort();
    restoreGenerations();
    restoreStorage();
  }
});

test('server Agent turns merge with local turns without duplicating the same turn', async () => {
  const restoreStorage = installLocalStorage();
  const restoreGenerations = installEmptyGenerationsClient();
  try {
    CreativeService.rememberAgentTurn('conv-merge', 'first local prompt', {
      id: 'local-agent-1',
      role: 'assistant',
      text: 'local answer',
      stage: 'completed',
      mode: 'agent',
      createdAt: '2026-12-21T09:00:05Z',
      generationId: 'gen-local',
      results: [{ resultId: 'res-local', kind: 'image', generationId: 'gen-local' }],
    });
    configureCreativeAgentHistoryPort({
      async listSessions() {
        return [{
          sessionId: 'session.merge',
          conversationId: 'conv-merge',
          title: 'Merged',
          updatedAt: '2026-12-21T09:10:00Z',
        }];
      },
      async loadTurns() {
        return [
          {
            prompt: 'first local prompt',
            createdAt: '2026-12-21T09:00:00Z',
            text: 'server copy of local answer',
            artifacts: [],
          },
          {
            prompt: 'second remote prompt',
            createdAt: '2026-12-21T09:10:00Z',
            text: 'remote answer',
            artifacts: [],
          },
        ];
      },
    });

    const loaded = await CreativeService.loadSession('conv-merge', {
      agentSessionId: 'session.merge',
      title: 'Merged',
    });
    assert.ok(loaded);
    assert.deepEqual(
      loaded.messages.map((message) => [message.role, message.text]),
      [
        ['user', 'first local prompt'],
        ['assistant', 'local answer'],
        ['user', 'second remote prompt'],
        ['assistant', 'remote answer'],
      ],
    );
  } finally {
    resetCreativeAgentHistoryPort();
    restoreGenerations();
    restoreStorage();
  }
});

test('default history port reads source-tagged sessions and reconstructs tool artifacts', async () => {
  const client = {
    ai: {
      agents: {
        sessions: {
          list: async () => ({
            items: [
              {
                sessionId: 'session.tagged',
                sourceModule: 'sdkwork-agents-pc-creative',
                sourceContextKind: 'creative_conversation',
                sourceContextId: 'conv-tagged',
                title: 'Tagged task',
                updatedAt: '2026-12-21T09:30:00Z',
              },
              {
                sessionId: 'session.chat',
                sourceModule: null,
                sourceContextKind: null,
                sourceContextId: null,
                title: 'Plain chat',
                updatedAt: '2026-12-21T09:31:00Z',
              },
            ],
            pageInfo: { hasMore: false, nextCursor: null },
          }),
        },
        sessionItems: {
          list: async () => ({
            items: [
              {
                itemId: 'item-1',
                kind: 'user_input',
                content: 'draw a red fox\n\n[Playground composition context]\n- ratio=16:9',
                sequence: '1',
                createdAt: '2026-12-21T09:20:00Z',
              },
              {
                itemId: 'item-2',
                kind: 'tool_result',
                toolCallId: 'call-1',
                toolName: 'mcp__generations__image.create',
                toolResult: {
                  status: 'succeeded',
                  content: JSON.stringify({
                    generation: { id: 'gen-fox', modality: 'image' },
                    results: [{
                      id: 'res-fox',
                      resultType: 'image',
                      assetId: 'asset-fox',
                      resourceSnapshot: { url: 'https://cdn.example/fox.png' },
                    }],
                  }),
                },
                sequence: '2',
                createdAt: '2026-12-21T09:20:10Z',
              },
              {
                itemId: 'item-3',
                kind: 'assistant_output',
                content: 'Done.',
                sequence: '3',
                createdAt: '2026-12-21T09:20:20Z',
              },
            ],
            pageInfo: { hasMore: false, nextCursor: null },
          }),
        },
      },
    },
  } as unknown as SdkworkAgentsAppClient;
  configureAgentsAppSdkClientProvider(() => client);
  try {
    const port = createDefaultAgentHistoryPort();
    const sessions = await port.listSessions();
    assert.deepEqual(sessions, [{
      sessionId: 'session.tagged',
      conversationId: 'conv-tagged',
      title: 'Tagged task',
      updatedAt: '2026-12-21T09:30:00Z',
    }]);
    const turns = await port.loadTurns('session.tagged');
    assert.deepEqual(turns, [{
      prompt: 'draw a red fox',
      createdAt: '2026-12-21T09:20:00Z',
      text: 'Done.',
      artifacts: [{
        kind: 'image',
        url: 'https://cdn.example/fox.png',
        generationId: 'gen-fox',
        resultId: 'res-fox',
        assetId: 'asset-fox',
      }],
    }]);
  } finally {
    resetAgentsAppSdkClient();
  }
});
