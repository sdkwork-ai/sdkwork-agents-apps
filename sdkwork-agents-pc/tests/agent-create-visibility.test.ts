import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createSdkworkAgentService,
  type AgentConfig,
} from '../packages/sdkwork-agents-pc-agents/src/services/AgentService';
import type { SdkworkAgentsAppClient } from '../packages/sdkwork-agents-pc-core/src/sdk/agentsAppSdkClient';

interface CapturedCreate {
  body?: Record<string, unknown>;
}

/**
 * Minimal app SDK client: records the create request and burns down the
 * composition-slot list the create path performs right after it.
 */
function createFakeClient(captured: CapturedCreate): SdkworkAgentsAppClient {
  return {
    ai: {
      agents: {
        create: async (body: Record<string, unknown>) => {
          captured.body = body;
          return {
            agentId: String(body.agentId),
            code: String(body.code),
            displayName: String(body.displayName),
            manifest: body.manifest ?? {},
          };
        },
        compositionSlots: {
          list: async () => ({
            items: [],
            pageInfo: {
              page: 1,
              pageSize: 20,
              totalPages: 0,
              totalItems: 0,
              hasMore: false,
            },
          }),
        },
      },
    },
  } as unknown as SdkworkAgentsAppClient;
}

const baseConfig: AgentConfig = {
  name: 'SDKWork Agents',
  description: 'Built-in conversational assistant.',
  type: 'normal',
};

/**
 * The built-in assistant id is unique per tenant, so the record is shared by
 * every member: provisioning it as `private` leaves everybody but its creator
 * with 404 on retrieve and 409 on create.
 */
test('creates the built-in assistant with tenant visibility', async () => {
  const captured: CapturedCreate = {};
  const service = createSdkworkAgentService(() => createFakeClient(captured));

  await service.createAgent({
    ...baseConfig,
    id: 'agent.chat.default',
    visibility: 'tenant',
  });

  assert.equal(captured.body?.visibility, 'tenant');
});

test('keeps ordinary agents private by default', async () => {
  const captured: CapturedCreate = {};
  const service = createSdkworkAgentService(() => createFakeClient(captured));

  await service.createAgent(baseConfig);

  assert.equal(captured.body?.visibility, 'private');
});

/**
 * The backend stores `manifest.agent_kind`, `runtime`, `distribution` and
 * `category_code` verbatim and returns them on every read
 * (`AGENTS_AGENT_KIND_AND_RUNTIME_SPEC.md` §6). The client projection is only
 * aligned if a created record maps back to the same delivery shape the editor
 * sent; otherwise a local agent would reopen as a conversation agent with no
 * archive.
 */
test('projects the manifest extension of a created record back onto the agent config', async () => {
  const client = {
    ai: {
      agents: {
        create: async (body: Record<string, unknown>) => ({
          agentId: String(body.agentId),
          code: String(body.code),
          displayName: String(body.displayName),
          manifest: {
            agent_kind: 'local-execution',
            runtime: {
              family: 'harness',
              engine: 'codex',
              protocol: 'harness.agent.runtime.v1',
            },
            distribution: {
              kind: 'archive',
              format: 'zip',
              driveUri: 'drive://agent-package/codex.zip',
              fileName: 'codex.zip',
              sizeBytes: '1024',
              entrypoint: 'codex/manifest.json',
            },
            category_code: 'local-execution',
          },
          managementProfile: { categoryId: 'local-execution' },
          implementationProviderId: 'provider.harness.local',
          implementationKind: 'protocol-adapter',
          implementationType: 'custom',
          status: 'draft',
          visibility: 'private',
          tags: ['local-execution'],
          allowedRoleCodes: [],
          version: '1',
        }),
        compositionSlots: {
          list: async () => ({
            items: [],
            pageInfo: {
              page: 1,
              pageSize: 20,
              totalPages: 0,
              totalItems: 0,
              hasMore: false,
            },
          }),
        },
      },
    },
  } as unknown as SdkworkAgentsAppClient;
  const service = createSdkworkAgentService(() => client);

  const created = await service.createAgent({
    name: 'Codex CLI',
    description: '本地编码智能体',
    type: 'normal',
    categoryId: 'local-execution',
    agentKind: 'local-execution',
    runtimeEngine: 'codex',
    distribution: {
      kind: 'archive',
      format: 'zip',
      archiveRef: 'archive.sdkwork.codex-cli',
      entrypoint: 'codex/manifest.json',
    },
  });

  assert.equal(created.agentKind, 'local-execution');
  assert.equal(created.runtimeEngine, 'codex');
  assert.equal(created.runtimeFamily, 'harness');
  assert.equal(created.runtimeProtocol, 'harness.agent.runtime.v1');
  assert.equal(created.distribution?.kind, 'archive');
  assert.equal(created.categoryId, 'local-execution');
});

function memorySlotClient(slots: readonly Record<string, unknown>[]): SdkworkAgentsAppClient {
  return {
    ai: {
      agents: {
        compositionSlots: {
          list: async () => ({
            items: [...slots],
            pageInfo: {
              page: 1,
              pageSize: 20,
              totalPages: 1,
              totalItems: slots.length,
              hasMore: false,
            },
          }),
        },
      },
    },
  } as unknown as SdkworkAgentsAppClient;
}

function memorySlot(enabled: boolean, targetRef: string): Record<string, unknown> {
  return {
    slotId: 'slot.agent.memory',
    slotKind: 'memory',
    targetModule: 'memory',
    targetRef,
    priority: 1,
    enabled,
    policyJson: '{}',
    status: 'active',
    version: '1',
  };
}

test('reads an enabled memory slot as the attached memory', async () => {
  const service = createSdkworkAgentService(() =>
    memorySlotClient([memorySlot(true, '4242')]),
  );

  assert.equal(await service.getAgentMemorySpaceId('agent.memory'), '4242');
});

test('ignores a disabled memory slot when reporting the attachment', async () => {
  const service = createSdkworkAgentService(() =>
    memorySlotClient([memorySlot(false, '4242')]),
  );

  assert.equal(await service.getAgentMemorySpaceId('agent.memory'), undefined);
});

/**
 * Agent updates are optimistic: the backend's `ensure_expected_version` rejects
 * a mutation that omits `expectedVersion` outright. The console's read-merge-
 * write path has the version in hand and must send it, otherwise every save
 * (avatar, archive, prompt) answers 400.
 */
test('sends the current record version when updating an agent', async () => {
  const updates: Array<Record<string, unknown>> = [];
  const baseRecord = {
    agentId: 'agent.expected-version',
    code: 'agent.expected-version',
    displayName: 'Before',
    description: 'd',
    manifest: { agent_kind: 'conversation' },
    managementProfile: {},
    implementationProviderId: 'provider.rig.rust',
    implementationKind: 'typed-local-provider',
    implementationType: 'rig-rust',
    status: 'draft',
    visibility: 'private',
    tags: [],
    allowedRoleCodes: [],
  };
  const client = {
    ai: {
      agents: {
        retrieve: async () => ({ ...baseRecord, version: '7' }),
        update: async (_id: string, body: Record<string, unknown>) => {
          updates.push(body);
          return { ...baseRecord, version: '8' };
        },
        compositionSlots: {
          list: async () => ({
            items: [],
            pageInfo: {
              page: 1,
              pageSize: 20,
              totalPages: 0,
              totalItems: 0,
              hasMore: false,
            },
          }),
        },
      },
    },
  } as unknown as SdkworkAgentsAppClient;
  const service = createSdkworkAgentService(() => client);

  await service.updateAgent('agent.expected-version', { name: 'After' });

  assert.equal(updates.length, 1);
  assert.equal(updates[0]?.expectedVersion, '7');
});
