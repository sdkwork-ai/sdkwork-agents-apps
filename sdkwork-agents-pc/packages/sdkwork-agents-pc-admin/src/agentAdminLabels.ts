import type { AgentRecord } from '@sdkwork/agents-pc-core/sdk/agentsBackendSdkClient';

import type { AgentAdminCopy } from './agentAdminCopy.ts';

/**
 * Localized labels of the managed-agent *wire* enums.
 *
 * Status and visibility travel as stable slugs (`draft`, `organization`, …);
 * the copy bundle owns their presentation. Both the agent catalog and the
 * visibility surface render them, so the lookup lives here instead of being
 * repeated per page, and an unknown slug still renders as itself rather than
 * as an empty cell.
 */
export function agentStatusLabel(copy: AgentAdminCopy, status: AgentRecord['status']): string {
  const labels: Record<string, string> = copy.status;
  return labels[status] ?? status;
}

export function agentVisibilityLabel(
  copy: AgentAdminCopy,
  visibility: AgentRecord['visibility'],
): string {
  const labels: Record<string, string> = copy.visibility;
  return labels[visibility] ?? visibility;
}
