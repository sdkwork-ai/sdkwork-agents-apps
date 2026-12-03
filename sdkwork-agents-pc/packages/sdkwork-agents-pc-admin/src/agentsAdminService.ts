import type {
  AgentCategoryRecord,
  AgentCategoryUpsertRequest,
  AgentRecord,
  AgentVisibilityPolicy,
  CreateAgentRequest,
  ExpertFeaturedShelfRecord,
  ExpertRecord,
  ExpertTeamMember,
  ExpertTeamRecord,
  RestoreAgentRequest,
  SdkWorkPageData,
  SdkworkBackendClient,
  UpdateAgentRequest,
  UpdateAgentStatusRequest,
  UpdateAgentVisibilityPolicyRequest,
  UpsertFeaturedShelfCommand,
} from '@sdkwork/agents-pc-core/sdk/agentsBackendSdkClient';

/**
 * List query parameters of the generated backend client. The generated API
 * barrel does not re-export the `*ListParams` interfaces, so the type is
 * derived from the client method signature it parameterizes.
 */
export type AgentsAdminListParams = Parameters<
  SdkworkBackendClient['ai']['agents']['list']
>[0];

/**
 * Catalog filters of the managed-agent list page.
 *
 * The three filters narrow the `ai.agents.list` request itself — keyword →
 * `q`, category → `categoryCode`, role scope → `roleCodes` (a sorted,
 * comma-joined list of the operator's own IAM role codes). Nothing is filtered
 * client-side after the page loads, so the visible rows and the endpoint's page
 * metadata always describe the same set.
 *
 * The generated client spells the two scope fields `categoryCode` / `roleCodes`
 * and serializes them as the `category_code` / `role_codes` query parameters.
 */
export type AgentListFilters = NonNullable<AgentsAdminListParams>;

/** List query parameters of the managed category catalog. */
export type AgentCategoriesAdminListParams = Parameters<
  SdkworkBackendClient['ai']['agentCategories']['list']
>[0];

export type {
  AgentCategoryRecord,
  AgentCategoryUpsertRequest,
  AgentRecord,
  CreateAgentRequest,
  ExpertFeaturedShelfRecord,
  ExpertRecord,
  ExpertTeamMember,
  ExpertTeamRecord,
  RestoreAgentRequest,
  UpdateAgentRequest,
  UpdateAgentStatusRequest,
  UpsertFeaturedShelfCommand,
};

/**
 * Runtime ports the Agents admin block needs from its composing host.
 *
 * The admin block never constructs transport itself: the host binds a backend
 * client factory (same-origin base URL, host session token manager) through
 * {@link configureAgentsAdminRuntime} before the first render, mirroring the
 * `configureAgentsConsoleRuntime` seam used by the Agents console embed.
 */
export interface AgentsAdminRuntime {
  getBackendSdkClient: () => SdkworkBackendClient;
}

let runtime: AgentsAdminRuntime | null = null;

export function configureAgentsAdminRuntime(next: AgentsAdminRuntime): void {
  runtime = next;
}

export function getAgentsAdminBackendSdkClient(): SdkworkBackendClient {
  if (!runtime) {
    throw new Error(
      'Agents admin runtime is not configured: call configureAgentsAdminRuntime({ getBackendSdkClient }) before rendering AgentsAdminPage',
    );
  }
  return runtime.getBackendSdkClient();
}

function nowIso(): string {
  return new Date().toISOString();
}

export async function listManagedAgents(
  params?: AgentsAdminListParams,
): Promise<SdkWorkPageData & { items: AgentRecord[] }> {
  return getAgentsAdminBackendSdkClient().ai.agents.list(params);
}

/** Reads the tenant's role-restriction switch for the Agent catalog. */
export async function getAgentVisibilityPolicy(): Promise<AgentVisibilityPolicy> {
  return getAgentsAdminBackendSdkClient().ai.agents.visibilityPolicy.retrieve();
}

/** Flips the tenant's role-restriction switch with optimistic concurrency. */
export async function updateAgentVisibilityPolicy(
  body: UpdateAgentVisibilityPolicyRequest,
): Promise<AgentVisibilityPolicy> {
  return getAgentsAdminBackendSdkClient().ai.agents.visibilityPolicy.update(body);
}

export async function createManagedAgent(
  body: Omit<CreateAgentRequest, 'requestedAt'>,
): Promise<AgentRecord> {
  return getAgentsAdminBackendSdkClient().ai.agents.create({ ...body, requestedAt: nowIso() });
}

export async function retrieveManagedAgent(agentId: string): Promise<AgentRecord> {
  return getAgentsAdminBackendSdkClient().ai.agents.retrieve(agentId);
}

export async function updateManagedAgent(
  agentId: string,
  body: Omit<UpdateAgentRequest, 'requestedAt'>,
): Promise<AgentRecord> {
  return getAgentsAdminBackendSdkClient().ai.agents.update(agentId, { ...body, requestedAt: nowIso() });
}

export async function updateManagedAgentStatus(
  agentId: string,
  targetStatus: UpdateAgentStatusRequest['targetStatus'],
  expectedVersion?: string,
): Promise<AgentRecord> {
  return getAgentsAdminBackendSdkClient().ai.agents.status.create(agentId, {
    targetStatus,
    ...(expectedVersion !== undefined ? { expectedVersion } : {}),
    requestedAt: nowIso(),
  });
}

export async function restoreManagedAgent(
  agentId: string,
  expectedVersion?: string,
): Promise<AgentRecord> {
  const body: RestoreAgentRequest = {
    ...(expectedVersion !== undefined ? { expectedVersion } : {}),
    requestedAt: nowIso(),
  };
  return getAgentsAdminBackendSdkClient().ai.agents.restore(agentId, body);
}

export async function listAgentCategories(
  params?: AgentCategoriesAdminListParams,
): Promise<SdkWorkPageData & { items: AgentCategoryRecord[] }> {
  return getAgentsAdminBackendSdkClient().ai.agentCategories.list(params);
}

export async function upsertAgentCategory(
  categoryCode: string,
  body: AgentCategoryUpsertRequest,
): Promise<AgentCategoryRecord> {
  return getAgentsAdminBackendSdkClient().ai.agentCategories.update(categoryCode, body);
}

/** Soft-deletes one category; the server refuses a subtree or referenced code. */
export async function deleteAgentCategory(categoryCode: string): Promise<void> {
  await getAgentsAdminBackendSdkClient().ai.agentCategories.delete(categoryCode);
}

/** Moves one category one position up or down among its siblings. */
export async function moveAgentCategory(
  categoryCode: string,
  direction: 'up' | 'down',
): Promise<void> {
  await getAgentsAdminBackendSdkClient().ai.agentCategories.move(categoryCode, { direction });
}

/** List the expert catalog's curated shelves through the unified contract. */
export async function listExpertFeaturedShelves(): Promise<ExpertFeaturedShelfRecord[]> {
  const page = await requireFeaturedShelvesApi().list({
    scope: 'expert',
    page: 1,
    pageSize: 200,
  });
  return page.items;
}

/** Place or replace one expert shelf and its whole member set. */
export async function upsertExpertFeaturedShelf(
  shelfCode: string,
  body: Omit<UpsertFeaturedShelfCommand, 'scope' | 'shelfCode'>,
): Promise<ExpertFeaturedShelfRecord> {
  return requireFeaturedShelvesApi().update(
    'expert',
    shelfCode,
    { ...body, scope: 'expert', shelfCode },
  );
}

/** Remove one expert shelf; the server also removes its members. */
export async function deleteExpertFeaturedShelf(shelfCode: string): Promise<void> {
  await requireFeaturedShelvesApi().delete('expert', shelfCode);
}

/**
 * The featured-shelves operations of the bound backend client.
 *
 * Curated shelves are an optional part of the backend surface: a host may bind
 * a backend client that does not expose `ai.agents.featuredShelves` (for
 * example a composing console whose backend only serves the capability
 * catalogs). Reading the node once, with a checked error, keeps that case a
 * readable message instead of the `Cannot read properties of undefined`
 * TypeError the property chain would otherwise raise.
 */
function requireFeaturedShelvesApi(): SdkworkBackendClient['ai']['agents']['featuredShelves'] {
  const featuredShelves = getAgentsAdminBackendSdkClient()?.ai?.agents?.featuredShelves;
  if (!featuredShelves) {
    throw new Error(
      'Featured shelves are unavailable: the bound backend client does not expose ai.agents.featuredShelves',
    );
  }
  return featuredShelves;
}

/** Expert catalog candidates for shelf membership (`agentId` is the item key). */
export async function listExpertFeaturedCandidates(): Promise<ExpertRecord[]> {
  const experts = getAgentsAdminBackendSdkClient()?.ai?.agents?.experts;
  if (!experts) {
    throw new Error(
      'Expert catalog is unavailable: the bound backend client does not expose ai.agents.experts',
    );
  }
  const page = await experts.list({
    page: 1,
    pageSize: 200,
  });
  return page.items;
}

/** List query parameters of the expert-team catalog (admin mirror). */
export type ExpertTeamsAdminListParams = Parameters<
  SdkworkBackendClient['ai']['agents']['expertTeams']['list']
>[0];

/**
 * The expert-team operations of the bound backend client.
 *
 * Teams are part of the seeded expert catalog, so they are read through the
 * admin mirror of the same handlers the app reads
 * (`/backend/v3/api/ai/expert_teams`). A host that binds a backend client
 * without the catalog (an older console build) gets a readable message instead
 * of a TypeError from the property chain.
 */
function requireExpertTeamsApi(): SdkworkBackendClient['ai']['agents']['expertTeams'] {
  const expertTeams = getAgentsAdminBackendSdkClient()?.ai?.agents?.expertTeams;
  if (!expertTeams) {
    throw new Error(
      'Expert teams are unavailable: the bound backend client does not expose ai.agents.expertTeams',
    );
  }
  return expertTeams;
}

/** Reads one page of the tenant's expert teams, newest catalog order. */
export async function listExpertTeams(
  params?: ExpertTeamsAdminListParams,
): Promise<SdkWorkPageData & { items: ExpertTeamRecord[] }> {
  return requireExpertTeamsApi().list(params);
}

/** Reads one expert team, including its members and coordinator settings. */
export async function retrieveExpertTeam(teamId: string): Promise<ExpertTeamRecord> {
  return requireExpertTeamsApi().retrieve(teamId);
}

/**
 * Replace one team's allowed role codes.
 *
 * An empty list means every role. The generated method table does not yet
 * include this operation, so the call goes through the client's public
 * `http` face with the same envelope the generated methods use; the server
 * validates the codes and answers with the updated team.
 */
export async function updateExpertTeamRoles(
  teamId: string,
  allowedRoleCodes: readonly string[],
): Promise<ExpertTeamRecord> {
  const client = getAgentsAdminBackendSdkClient();
  return client.http.request<ExpertTeamRecord>(
    `/backend/v3/api/ai/expert_teams/${encodeURIComponent(teamId)}/roles`,
    {
      method: 'PUT',
      body: { allowedRoleCodes: [...allowedRoleCodes] },
      sdkworkUnwrapKind: 'item',
    },
  );
}
