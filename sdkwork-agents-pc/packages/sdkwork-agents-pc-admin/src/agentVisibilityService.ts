/**
 * Governance writes of the Agent visibility surface.
 *
 * Visibility (`可见范围`) and the visible-role assignment (`可见角色`) are an
 * independent admin capability: creating an agent never collects them, and the
 * creation flow never sends them. This module is the only place the admin
 * surface writes either field, so the governance rule has one owner.
 */

import { normalizeAllowedRoleCodes } from './components/agentsRoleCatalog.ts';
import { updateManagedAgent, type AgentRecord } from './agentsAdminService.ts';

/** The two governance fields one managed agent carries. */
export interface ManagedAgentVisibilityPatch {
  /** Who can reach the agent at all (`private`/`organization`/`tenant`/`public`). */
  visibility: AgentRecord['visibility'];
  /**
   * IAM role codes allowed to see and run the agent.
   *
   * An empty list is the record's "every role" state, which is how the backend
   * reads an empty `allowed_role_codes` array.
   */
  allowedRoleCodes: readonly string[];
}

/** Canonical, sorted, valid role codes of a selection. */
export function normalizeManagedAgentRoleCodes(codes: readonly string[]): string[] {
  return normalizeAllowedRoleCodes(codes);
}

/**
 * Writes scope and visible roles of one managed agent.
 *
 * `expectedVersion` is the version the drawer opened with: sending it makes the
 * write optimistic, so two operators editing the same agent cannot silently
 * overwrite each other's governance decision.
 */
export async function updateManagedAgentVisibility(
  agentId: string,
  patch: ManagedAgentVisibilityPatch,
  expectedVersion?: string,
): Promise<AgentRecord> {
  return updateManagedAgent(agentId, {
    visibility: patch.visibility,
    allowedRoleCodes: normalizeManagedAgentRoleCodes(patch.allowedRoleCodes),
    ...(expectedVersion !== undefined ? { expectedVersion } : {}),
  });
}
