/**
 * Mapping between the shared creation flow's app model and managed agent
 * records — pure, transport-free, and therefore unit-testable in Node.
 *
 * The *transport* (`agentManagedCreation.ts`) mounts the console's
 * `AgentCreationFlow` over `ai.agents`; this module owns the contract those
 * two sides agree on:
 *
 * - identity (`agentId`/`code`),
 * - the manifest that carries the delivery shape (`agent_kind`, `runtime`,
 *   `category_code`, `distribution`),
 * - the management profile that carries presentation/editor state,
 * - the implementation binding implied by the runtime descriptor,
 * - and the category tree the create dialog renders.
 *
 * Two rules are structural here:
 *
 * 1. Creation never decides reachability. The create payload uses a fixed
 *    conservative default and *no* mapping writes `visibility` or
 *    `allowedRoleCodes` in an update: governance happens on the dedicated
 *    Agent visibility surface.
 * 2. Updates are read-modify-write merges. The flow sends narrow patches (a
 *    persisted avatar, an uploaded archive), so a payload built from the patch
 *    alone would drop everything the operator authored.
 */

import {
  buildConversationRuntime,
  buildLocalArchiveDistribution,
  buildLocalExecutionRuntime,
  DEFAULT_LOCAL_AGENT_ENGINE_ID,
  isAgentArchiveDistribution,
  isAgentKind,
  type AgentKind,
  type AgentRuntimeDescriptor,
} from '@sdkwork/agents-pc-core/domain/agentRuntimeCatalog';
import type {
  AgentCategoryRecord,
  AgentRecord,
} from '@sdkwork/agents-pc-core/sdk/agentsBackendSdkClient';
import type {
  AgentCategoryNode,
  AgentAuthoringConfig,
} from '@sdkwork/agents-pc-agent-authoring';
import { DEFAULT_AGENT_VISIBILITY } from '@sdkwork/agents-pc-agent-authoring';

import type { CreateAgentRequest, UpdateAgentRequest } from './agentsAdminService.ts';

/** Create payload the admin transport sends; the service adds `requestedAt`. */
export type ManagedAgentCreateDraft = Omit<CreateAgentRequest, 'requestedAt'>;

/** Update payload the admin transport sends; the service adds `requestedAt`. */
export type ManagedAgentUpdateDraft = Omit<UpdateAgentRequest, 'requestedAt'>;

type ManagedAgentProfile = NonNullable<CreateAgentRequest['managementProfile']>;

/**
 * Visibility of a freshly created managed agent.
 *
 * Creation deliberately collects no scope: an operator grants visibility from
 * the Agent visibility surface. The default therefore matches the app/console
 * default instead of exposing a new catalog record to the whole tenant before
 * anyone decided it should be reachable.
 */
export const MANAGED_AGENT_CREATE_VISIBILITY: AgentRecord['visibility'] =
  DEFAULT_AGENT_VISIBILITY;

/** Runtime descriptor implied by the delivery shape and engine of an agent. */
function resolveRuntime(
  config: Pick<AgentAuthoringConfig, 'agentKind' | 'runtimeEngine'>,
): AgentRuntimeDescriptor {
  return (config.agentKind ?? 'conversation') === 'local-execution'
    ? buildLocalExecutionRuntime(config.runtimeEngine)
    : buildConversationRuntime();
}

/** Implementation binding of a runtime descriptor (`AGENTS_PROVIDER_TAXONOMY_SPEC`). */
function implementationTypeOf(runtime: AgentRuntimeDescriptor): AgentRecord['implementationType'] {
  return runtime.family === 'harness' ? 'custom' : 'rig-rust';
}

function implementationKindOf(
  runtime: AgentRuntimeDescriptor,
): NonNullable<AgentRecord['implementationKind']> {
  switch (runtime.implementation_kind) {
    case 'manifest-only':
    case 'process-adapter':
    case 'protocol-adapter':
      return runtime.implementation_kind;
    default:
      return 'typed-local-provider';
  }
}

/** Reads `manifest.agent_kind`, falling back to the hosted conversation shape. */
function manifestAgentKind(manifest: Record<string, unknown>): AgentKind {
  return isAgentKind(manifest.agent_kind) ? manifest.agent_kind : 'conversation';
}

/** Reads the engine id a local agent declares in `manifest.runtime.engine`. */
function manifestRuntimeEngine(manifest: Record<string, unknown>): string {
  const runtime = manifest.runtime;
  if (runtime && typeof runtime === 'object') {
    const engine = (runtime as { engine?: unknown }).engine;
    if (typeof engine === 'string' && engine.length > 0) {
      return engine;
    }
  }
  return DEFAULT_LOCAL_AGENT_ENGINE_ID;
}

/** Reads the archive distribution descriptor a local agent carries. */
function manifestDistribution(manifest: Record<string, unknown>) {
  return isAgentArchiveDistribution(manifest.distribution) ? manifest.distribution : undefined;
}

/**
 * Kernel manifest defaults a managed record must carry.
 *
 * The management API parses `manifest` with the kernel `AgentManifest` parser,
 * which rejects the whole create/update with `400 validation - missing field`
 * when a required key is absent. The creation flow only collects presentation
 * fields, so creation fills the same delivery-neutral defaults the console
 * sends; an update inherits whatever the record already carries.
 */
const KERNEL_MANIFEST_SCHEMA_VERSION = '1.0.0';
const KERNEL_MANIFEST_VERSION = '0.1.0';
const KERNEL_MANIFEST_DOMAIN = 'intelligence';
const KERNEL_MANIFEST_OWNER_NAME = 'sdkwork-agents-pc';
const KERNEL_MANIFEST_STATUS = 'active';
const DEFAULT_REQUIRED_CAPABILITY_IDS = ['model.chat'] as const;
const DEFAULT_OPTIONAL_CAPABILITY_IDS = ['tool.invoke', 'knowledge.read', 'memory.query'] as const;
const DEFAULT_EVENT_FAMILIES = ['agent.lifecycle'] as const;

function readManifestString(
  manifest: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = manifest[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function readManifestStringArray(
  manifest: Record<string, unknown>,
  key: string,
): string[] | undefined {
  const value = manifest[key];
  if (!Array.isArray(value)) {
    return undefined;
  }
  const entries = value.filter((entry): entry is string => typeof entry === 'string');
  return entries.length > 0 ? entries : undefined;
}

/**
 * Normalizes a capability list onto the kernel wire shape.
 *
 * The kernel parser reads capability requirements as objects carrying
 * `capability_id`, while the management response projects the same list as
 * plain ids. Normalizing on write keeps a replayed record's capabilities
 * instead of silently narrowing them to whatever the fallback lists.
 */
function capabilityRequirements(
  manifest: Record<string, unknown>,
  key: string,
  fallback: readonly string[],
): Array<{ capability_id: string }> {
  const value = manifest[key];
  const ids: string[] = [];
  if (Array.isArray(value)) {
    for (const entry of value) {
      if (typeof entry === 'string' && entry.trim().length > 0) {
        ids.push(entry.trim());
        continue;
      }
      if (entry && typeof entry === 'object') {
        const capabilityId = (entry as { capability_id?: unknown }).capability_id;
        if (typeof capabilityId === 'string' && capabilityId.trim().length > 0) {
          ids.push(capabilityId.trim());
        }
      }
    }
  }
  const effective = ids.length > 0 ? ids : fallback;
  return effective.map((capabilityId) => ({ capability_id: capabilityId }));
}

/** Reads the owner name a stored manifest carries, tolerating both shapes. */
function manifestOwnerName(manifest: Record<string, unknown>): string {
  const owner = manifest.owner;
  if (owner && typeof owner === 'object') {
    const name = (owner as { name?: unknown }).name;
    if (typeof name === 'string' && name.trim().length > 0) {
      return name.trim();
    }
  }
  return readManifestString(manifest, 'owner_name') ?? KERNEL_MANIFEST_OWNER_NAME;
}

/**
 * Builds the manifest of a managed agent.
 *
 * The manifest is the only place a managed record carries its delivery shape,
 * because the backend keeps provider-neutral fields on the record and the
 * descriptor in the manifest. Existing keys are preserved so unrelated
 * manifest content authored through the admin editor survives.
 */
function buildManagedAgentManifest(
  config: Partial<AgentAuthoringConfig>,
  agentId: string,
  base: Record<string, unknown>,
): Record<string, unknown> {
  const agentKind = config.agentKind ?? manifestAgentKind(base);
  const runtime = resolveRuntime({
    agentKind,
    runtimeEngine: config.runtimeEngine ?? manifestRuntimeEngine(base),
  });
  const categoryCode = (
    config.categoryId ?? (typeof base.category_code === 'string' ? base.category_code : '')
  ).trim();
  const distribution =
    agentKind === 'local-execution'
      ? (config.distribution !== undefined
        ? (isAgentArchiveDistribution(config.distribution) ? config.distribution : undefined)
        : manifestDistribution(base)) ?? buildLocalArchiveDistribution(runtime.engine)
      : undefined;

  const manifest: Record<string, unknown> = {
    ...base,
    schema_version: readManifestString(base, 'schema_version') ?? KERNEL_MANIFEST_SCHEMA_VERSION,
    manifest_type: 'agent',
    agent_id: agentId,
    name: agentId,
    display_name: (config.name ?? readManifestString(base, 'display_name') ?? agentId).trim()
      || agentId,
    description: (config.description ?? readManifestString(base, 'description') ?? '').trim(),
    version: readManifestString(base, 'version') ?? KERNEL_MANIFEST_VERSION,
    domain: categoryCode || readManifestString(base, 'domain') || KERNEL_MANIFEST_DOMAIN,
    agent_kind: agentKind,
    runtime,
    required_capabilities: capabilityRequirements(
      base,
      'required_capabilities',
      DEFAULT_REQUIRED_CAPABILITY_IDS,
    ),
    optional_capabilities: capabilityRequirements(
      base,
      'optional_capabilities',
      DEFAULT_OPTIONAL_CAPABILITY_IDS,
    ),
    event_families: readManifestStringArray(base, 'event_families') ?? [...DEFAULT_EVENT_FAMILIES],
    owner: { name: manifestOwnerName(base) },
    status: readManifestString(base, 'status') ?? KERNEL_MANIFEST_STATUS,
    ...(distribution ? { distribution } : {}),
  };
  if (categoryCode) {
    manifest.category_code = categoryCode;
  } else {
    delete manifest.category_code;
  }
  if (!distribution) {
    delete manifest.distribution;
  }
  return manifest;
}

/**
 * Builds the management profile of a managed agent.
 *
 * The profile holds presentation and editor state (`categoryId`, `avatar`,
 * prompt/model defaults). Creation contributes category and avatar only; the
 * rest is inherited from the record being updated or left to the console
 * editor.
 */
function buildManagedAgentProfile(
  config: Partial<AgentAuthoringConfig>,
  base: ManagedAgentProfile,
): ManagedAgentProfile {
  const categoryId = (config.categoryId ?? base.categoryId ?? '').trim();
  const avatar = (config.avatar ?? base.avatar ?? '').trim();
  // A local agent executes on the host: the managed in-process route would
  // place it where its archive does not exist, so the flow's route choice is
  // persisted like the console's, not dropped on the way to the API.
  const executionRoute = config.executionRoute ?? base.executionRoute;
  const type = config.type ?? base.type;
  const profile: ManagedAgentProfile = { ...base };
  if (categoryId) {
    profile.categoryId = categoryId;
  } else {
    delete profile.categoryId;
  }
  if (avatar) {
    profile.avatar = avatar;
  } else {
    delete profile.avatar;
  }
  if (executionRoute) {
    profile.executionRoute = executionRoute;
  } else {
    delete profile.executionRoute;
  }
  if (type) {
    profile.type = type;
  } else {
    delete profile.type;
  }
  return profile;
}

/**
 * Builds the create payload from the creation flow's draft.
 *
 * `agentId` is always supplied: the console's service derives it from the
 * shared business-id grammar, and the transport does the same here, so the two
 * surfaces cannot drift apart on identity.
 */
export function buildManagedAgentCreateRequest(
  config: AgentAuthoringConfig,
  agentId: string,
): ManagedAgentCreateDraft {
  const runtime = resolveRuntime(config);
  const categoryCode = (config.categoryId ?? '').trim();
  return {
    agentId,
    code: agentId,
    displayName: config.name.trim(),
    description: config.description.trim() ? config.description.trim() : null,
    manifest: buildManagedAgentManifest(config, agentId, {}),
    managementProfile: buildManagedAgentProfile(config, {}),
    implementationType: implementationTypeOf(runtime),
    implementationKind: implementationKindOf(runtime),
    implementationProviderId: runtime.provider_id ?? null,
    visibility: config.visibility ?? MANAGED_AGENT_CREATE_VISIBILITY,
    tags: categoryCode ? [categoryCode] : [],
    allowedRoleCodes: [],
  };
}

/**
 * Builds the update payload for a patch coming from the creation flow.
 *
 * `visibility` and `allowedRoleCodes` are intentionally absent: an update from
 * the creation flow is not a governance change, and the visibility surface is
 * the only writer of those fields.
 */
export function buildManagedAgentUpdateRequest(
  record: AgentRecord,
  patch: Partial<AgentAuthoringConfig>,
): ManagedAgentUpdateDraft {
  const agentKind = patch.agentKind ?? manifestAgentKind(record.manifest);
  const runtime = resolveRuntime({
    agentKind,
    runtimeEngine: patch.runtimeEngine ?? manifestRuntimeEngine(record.manifest),
  });
  const manifest = buildManagedAgentManifest(
    { ...patch, agentKind },
    record.agentId,
    record.manifest,
  );
  const categoryCode = (patch.categoryId ?? '').trim();
  /**
   * Delivery shape change, not every update, re-binds the implementation.
   *
   * The flow also updates presentation (a persisted avatar) and distribution
   * (an uploaded archive); re-deriving the binding there would silently migrate
   * records created under an older admin default (`sdkwork-native`) to the
   * console default. Re-binding is therefore tied to the operator actually
   * changing the agent kind or engine.
   */
  const shapeChanged = patch.agentKind !== undefined || patch.runtimeEngine !== undefined;

  return {
    displayName: (patch.name ?? record.displayName).trim(),
    description: (patch.description ?? record.description ?? '').trim() || null,
    manifest,
    managementProfile: buildManagedAgentProfile(patch, record.managementProfile ?? {}),
    implementationType: shapeChanged
      ? implementationTypeOf(runtime)
      : record.implementationType,
    implementationKind: shapeChanged
      ? implementationKindOf(runtime)
      : (record.implementationKind ?? implementationKindOf(runtime)),
    implementationProviderId: shapeChanged
      ? (runtime.provider_id ?? null)
      : (record.implementationProviderId ?? null),
    ...(patch.categoryId !== undefined ? { tags: categoryCode ? [categoryCode] : [] } : {}),
    expectedVersion: record.version,
  };
}

/** Projects a managed record onto the creation flow's app model. */
export function agentConfigFromManagedAgent(record: AgentRecord): AgentAuthoringConfig {
  const agentKind = manifestAgentKind(record.manifest);
  const profile = record.managementProfile ?? {};
  return {
    id: record.agentId,
    name: record.displayName,
    description: record.description ?? '',
    avatar: profile.avatar,
    type: profile.type ?? 'normal',
    visibility: record.visibility,
    categoryId: profile.categoryId ?? (typeof record.manifest.category_code === 'string'
      ? record.manifest.category_code
      : undefined),
    agentKind,
    status: record.status,
    implementationType: record.implementationType,
    implementationKind: record.implementationKind ?? undefined,
    distribution: manifestDistribution(record.manifest),
    allowedRoleCodes: record.allowedRoleCodes,
    ...(agentKind === 'local-execution'
      ? { runtimeEngine: manifestRuntimeEngine(record.manifest) }
      : {}),
  };
}

/** True when a category has no child, so an agent may reference it. */
function isLeafCategory(
  category: AgentCategoryRecord,
  childrenByParent: ReadonlyMap<string, readonly AgentCategoryRecord[]>,
): boolean {
  return (childrenByParent.get(category.id) ?? []).length === 0;
}

function toCategoryNode(category: AgentCategoryRecord): AgentCategoryNode {
  return {
    code: category.categoryCode,
    label: category.name,
    description: category.description ?? '',
    iconRef: category.iconRef ?? '',
    children: [],
  };
}

/**
 * Maps the managed category catalog onto the creation flow's category tree.
 *
 * The shared dialog renders a domain row per parent and its assignable
 * specialties as options, so the managed tree is flattened to that shape:
 * every active leaf becomes an option under its root domain. Categories an
 * agent cannot reference (intermediate rows) are therefore not offered, and a
 * tree with no active leaf falls back to `fallback` — the seeded taxonomy the
 * console uses — so the create dialog never renders an empty selector.
 */
export function managedAgentCategoryTaxonomy(
  categories: readonly AgentCategoryRecord[],
  fallback: readonly AgentCategoryNode[],
): readonly AgentCategoryNode[] {
  const active = categories.filter((category) => category.lifecycleStatus === 'active');
  if (active.length === 0) {
    return fallback;
  }
  const byId = new Map(active.map((category) => [category.id, category]));
  const childrenByParent = new Map<string, AgentCategoryRecord[]>();
  for (const category of active) {
    if (!category.parentId || !byId.has(category.parentId)) continue;
    const bucket = childrenByParent.get(category.parentId) ?? [];
    bucket.push(category);
    childrenByParent.set(category.parentId, bucket);
  }
  const roots = active.filter(
    (category) => !category.parentId || !byId.has(category.parentId),
  );

  const leavesBelow = (root: AgentCategoryRecord): AgentCategoryRecord[] => {
    const collected: AgentCategoryRecord[] = [];
    const queue = [...(childrenByParent.get(root.id) ?? [])];
    while (queue.length > 0) {
      const next = queue.shift();
      if (!next) break;
      if (isLeafCategory(next, childrenByParent)) {
        collected.push(next);
      } else {
        queue.push(...(childrenByParent.get(next.id) ?? []));
      }
    }
    return collected.sort(
      (left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name),
    );
  };

  const nodes = roots
    .slice()
    .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name))
    .map((root) => {
      const leaves = leavesBelow(root);
      const children = leaves.length > 0
        ? leaves
        : isLeafCategory(root, childrenByParent)
          ? [root]
          : [];
      return { ...toCategoryNode(root), children: children.map(toCategoryNode) };
    })
    .filter((node) => node.children.length > 0);

  return nodes.length > 0 ? nodes : fallback;
}
