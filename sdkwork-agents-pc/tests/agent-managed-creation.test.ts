import assert from 'node:assert/strict';
import test from 'node:test';

import type {
  AgentCategoryRecord,
  AgentRecord,
} from '../packages/sdkwork-agents-pc-core/src/sdk/agentsBackendSdkClient';
import type { AgentConfig } from '../packages/sdkwork-agents-pc-agents/src/services/AgentService';
import {
  agentConfigFromManagedAgent,
  buildManagedAgentCreateRequest,
  buildManagedAgentUpdateRequest,
  managedAgentCategoryTaxonomy,
  type ManagedAgentCreateDraft,
} from '../packages/sdkwork-agents-pc-admin/src/agentManagedCreationModel';
import { buildAgentConfigFromBasics } from '../packages/sdkwork-agents-pc-agent-authoring/src/agentCreationModel';

const CREATED_AT = '2026-01-01T00:00:00.000Z';

function conversationConfig(overrides: Partial<AgentConfig> = {}): AgentConfig {
  return {
    name: 'Contract reviewer',
    description: 'Reviews procurement contracts.',
    type: 'normal',
    categoryId: 'legal',
    agentKind: 'conversation',
    ...overrides,
  };
}

function managedRecord(overrides: Partial<AgentRecord> = {}): AgentRecord {
  return {
    id: '1',
    agentId: 'agent.pc.contract-reviewer.abc123def456',
    tenantId: '10',
    organizationId: '20',
    ownerUserId: '30',
    code: 'agent.pc.contract-reviewer.abc123def456',
    displayName: 'Contract reviewer',
    description: 'Reviews procurement contracts.',
    manifest: {
      agent_kind: 'conversation',
      runtime: { family: 'rig', engine: 'rig' },
      category_code: 'legal',
      authored_by: 'console',
    },
    managementProfile: { categoryId: 'legal', systemPrompt: 'Be precise.' },
    implementationProviderId: 'provider.rig.rust',
    implementationKind: 'typed-local-provider',
    implementationType: 'rig-rust',
    status: 'active',
    visibility: 'organization',
    tags: ['legal'],
    allowedRoleCodes: ['org_admin'],
    version: '7',
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  };
}

function category(
  id: string,
  categoryCode: string,
  name: string,
  parentId: string | null,
  sortOrder = 0,
): AgentCategoryRecord {
  return {
    id,
    uuid: `uuid-${id}`,
    tenantId: '10',
    organizationId: '20',
    categoryCode,
    name,
    description: null,
    parentId,
    sortOrder,
    iconRef: null,
    tags: [],
    attributes: {},
    lifecycleStatus: 'active',
    version: '1',
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  } as AgentCategoryRecord;
}

test('creation derives the shared identity, a conservative scope and the runtime binding', () => {
  const request: ManagedAgentCreateDraft = buildManagedAgentCreateRequest(
    conversationConfig(),
    'agent.pc.contract-reviewer.abc123def456',
  );

  assert.equal(request.agentId, 'agent.pc.contract-reviewer.abc123def456');
  assert.equal(request.code, request.agentId);
  assert.equal(request.displayName, 'Contract reviewer');
  assert.equal(request.description, 'Reviews procurement contracts.');

  // Reachability is not a creation decision: a new record starts private and
  // open to every role until the visibility surface says otherwise.
  assert.equal(request.visibility, 'private');
  assert.deepEqual(request.allowedRoleCodes, []);

  // The binding follows the runtime descriptor the console writes.
  assert.equal(request.implementationType, 'rig-rust');
  assert.equal(request.implementationKind, 'typed-local-provider');
  assert.equal(request.implementationProviderId, 'provider.rig.rust');

  assert.equal(request.manifest.agent_kind, 'conversation');
  assert.equal(request.manifest.category_code, 'legal');
  assert.deepEqual(request.tags, ['legal']);
  assert.equal(request.managementProfile?.categoryId, 'legal');
});

test('a local agent is created as a custom harness implementation with an archive', () => {
  const request = buildManagedAgentCreateRequest(
    conversationConfig({ agentKind: 'local-execution', runtimeEngine: 'codex', categoryId: '' }),
    'agent.pc.local.abc123def456',
  );

  assert.equal(request.implementationType, 'custom');
  assert.equal(request.implementationKind, 'protocol-adapter');
  assert.equal(request.implementationProviderId, 'provider.harness.local');
  assert.equal(request.manifest.agent_kind, 'local-execution');

  const runtime = request.manifest.runtime as { family: string; engine: string };
  assert.equal(runtime.family, 'harness');
  assert.equal(runtime.engine, 'codex');

  const distribution = request.manifest.distribution as { archiveRef: string; format: string };
  assert.equal(distribution.format, 'zip');
  assert.ok(distribution.archiveRef.length > 0);
  assert.deepEqual(request.tags, []);
});

/**
 * Kernel keys `AgentManifest::from_json` reads before the record can exist.
 *
 * The management API parses `manifest` with that parser on create and update,
 * so a missing key rejects the whole write with `400 validation - missing
 * field`; this assertion is the contract test the transport otherwise lacks.
 */
const KERNEL_MANIFEST_STRING_KEYS = [
  'schema_version',
  'manifest_type',
  'agent_id',
  'name',
  'display_name',
  'description',
  'version',
  'domain',
  'status',
] as const;

function assertKernelManifest(
  manifest: Record<string, unknown>,
  agentId: string,
): void {
  for (const key of KERNEL_MANIFEST_STRING_KEYS) {
    assert.equal(typeof manifest[key], 'string', `manifest.${key} must be a string`);
    assert.notEqual((manifest[key] as string).length, 0, `manifest.${key} must not be empty`);
  }
  assert.equal(manifest.manifest_type, 'agent');
  assert.equal(manifest.agent_id, agentId);
  assert.equal(manifest.name, agentId);
  assert.ok(Array.isArray(manifest.event_families), 'event_families must be an array');
  assert.ok((manifest.event_families as unknown[]).every((entry) => typeof entry === 'string'));
  // Capability requirements are objects on the write path; a bare id list is
  // accepted by the parser but narrows the record to zero capabilities.
  for (const key of ['required_capabilities', 'optional_capabilities'] as const) {
    const requirements = manifest[key] as Array<{ capability_id?: unknown }>;
    assert.ok(Array.isArray(requirements), `${key} must be an array`);
    assert.ok(requirements.length > 0, `${key} must carry at least one requirement`);
    for (const requirement of requirements) {
      assert.equal(typeof requirement.capability_id, 'string');
    }
  }
  const owner = manifest.owner as { name?: unknown };
  assert.equal(typeof owner?.name, 'string');
  assert.notEqual((owner.name as string).length, 0);
}

test('a create payload carries every kernel-required manifest key', () => {
  const agentId = 'agent.pc.contract-reviewer.abc123def456';
  const request = buildManagedAgentCreateRequest(conversationConfig(), agentId);
  assertKernelManifest(request.manifest, agentId);

  const local = buildManagedAgentCreateRequest(
    conversationConfig({ agentKind: 'local-execution', runtimeEngine: 'codex', categoryId: '' }),
    'agent.pc.local.abc123def456',
  );
  assertKernelManifest(local.manifest, 'agent.pc.local.abc123def456');
});

test('an update keeps the kernel manifest complete and normalizes capabilities', () => {
  const record = managedRecord({
    manifest: {
      // Wire shape the API returns: capabilities are bare ids.
      ...managedRecord().manifest,
      schema_version: '1.0.0',
      manifest_type: 'agent',
      agent_id: 'agent.pc.contract-reviewer.abc123def456',
      name: 'agent.pc.contract-reviewer.abc123def456',
      display_name: 'Contract reviewer',
      description: 'Reviews procurement contracts.',
      version: '0.1.0',
      domain: 'legal',
      required_capabilities: ['model.chat'],
      optional_capabilities: ['tool.invoke', 'knowledge.read'],
      event_families: ['agent.lifecycle'],
      owner: { name: 'console' },
      status: 'active',
    },
  });
  const request = buildManagedAgentUpdateRequest(record, { avatar: 'drive://avatar.png' });
  const manifest = request.manifest as Record<string, unknown>;

  assertKernelManifest(manifest, record.agentId);
  assert.deepEqual(manifest.required_capabilities, [{ capability_id: 'model.chat' }]);
  assert.deepEqual(manifest.optional_capabilities, [
    { capability_id: 'tool.invoke' },
    { capability_id: 'knowledge.read' },
  ]);
  assert.deepEqual(manifest.owner, { name: 'console' });
  assert.equal(manifest.authored_by, 'console');
});

test('a local agent keeps the host execution route in its management profile', () => {
  // The creation flow derives the route from the basics draft; the transport
  // must persist it instead of falling back to the deployment default.
  const localConfig = buildAgentConfigFromBasics({
    name: 'Local runner',
    description: 'Runs on the host.',
    categoryId: '',
    agentKind: 'local-execution',
    runtimeEngine: 'codex',
  });
  const request = buildManagedAgentCreateRequest(
    localConfig,
    'agent.pc.local.abc123def456',
  );
  assert.equal(request.managementProfile?.executionRoute, 'host');
  assert.equal(request.managementProfile?.type, 'normal');
});

test('an update merges the record and never writes governance', () => {
  const record = managedRecord();
  const request = buildManagedAgentUpdateRequest(record, { avatar: 'drive://avatar.png' });

  // Narrow patch: what the record already had survives.
  assert.equal(request.displayName, 'Contract reviewer');
  assert.equal(request.manifest?.agent_kind, 'conversation');
  assert.equal(request.manifest?.category_code, 'legal');
  assert.equal(request.manifest?.authored_by, 'console');
  assert.equal(request.managementProfile?.systemPrompt, 'Be precise.');
  assert.equal(request.managementProfile?.avatar, 'drive://avatar.png');

  // Governance fields are the visibility surface's, not the flow's.
  assert.equal('visibility' in request, false);
  assert.equal('allowedRoleCodes' in request, false);
  // Tags are untouched unless the patch changes the category.
  assert.equal('tags' in request, false);

  // Optimistic write against the version the flow read.
  assert.equal(request.expectedVersion, '7');
});

test('a category patch rewrites the tag list of the record', () => {
  const cleared = buildManagedAgentUpdateRequest(managedRecord(), { categoryId: '' });
  assert.deepEqual(cleared.tags, []);
  assert.equal(cleared.manifest?.category_code, undefined);

  const moved = buildManagedAgentUpdateRequest(managedRecord(), { categoryId: 'finance' });
  assert.deepEqual(moved.tags, ['finance']);
  assert.equal(moved.manifest?.category_code, 'finance');
});

test('presentation updates keep the stored implementation binding', () => {
  // Records created under the retired admin default must not be migrated to the
  // console default just because someone saved an avatar.
  const legacy = managedRecord({ implementationType: 'sdkwork-native', implementationKind: 'manifest-only' });
  const avatar = buildManagedAgentUpdateRequest(legacy, { avatar: 'drive://avatar.png' });
  assert.equal(avatar.implementationType, 'sdkwork-native');
  assert.equal(avatar.implementationKind, 'manifest-only');

  // Changing the delivery shape does re-bind it.
  const switched = buildManagedAgentUpdateRequest(legacy, { agentKind: 'local-execution', runtimeEngine: 'codex' });
  assert.equal(switched.implementationType, 'custom');
  assert.equal(switched.implementationKind, 'protocol-adapter');
  assert.equal(switched.implementationProviderId, 'provider.harness.local');
});

test('a record projects onto the creation flow model', () => {
  const config = agentConfigFromManagedAgent(managedRecord());
  assert.equal(config.id, 'agent.pc.contract-reviewer.abc123def456');
  assert.equal(config.name, 'Contract reviewer');
  assert.equal(config.categoryId, 'legal');
  assert.equal(config.agentKind, 'conversation');
  assert.equal(config.visibility, 'organization');
  assert.deepEqual(config.allowedRoleCodes, ['org_admin']);
});

test('the managed category catalog flattens to the dialog tree', () => {
  const categories = [
    category('1', 'technology', 'Technology', null, 1),
    category('2', 'engineering', 'Engineering', '1', 2),
    category('3', 'data-ai', 'Data & AI', '1', 1),
    category('4', 'business', 'Business', null, 2),
    category('5', 'marketing', 'Marketing', '4', 1),
    // An intermediate row is not assignable and must not become an option.
    category('6', 'specialist', 'Specialist', '2', 1),
    category('7', 'backend', 'Backend', '6', 1),
  ];

  const tree = managedAgentCategoryTaxonomy(categories, []);
  assert.deepEqual(tree.map((node) => node.code), ['technology', 'business']);
  // Leaves are ordered by sortOrder then name, whichever branch they sit on.
  assert.deepEqual(
    tree[0].children.map((leaf) => leaf.code),
    ['backend', 'data-ai'],
  );
  assert.deepEqual(
    tree[1].children.map((leaf) => leaf.code),
    ['marketing'],
  );
});

test('the category taxonomy falls back when the catalog has no active leaf', () => {
  const fallback = [
    { code: 'fallback', label: 'Fallback', description: '', iconRef: '', children: [] },
  ];
  assert.deepEqual(
    managedAgentCategoryTaxonomy([], fallback).map((node) => node.code),
    ['fallback'],
  );
});
