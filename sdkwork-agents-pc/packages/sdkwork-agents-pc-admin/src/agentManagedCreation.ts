/**
 * Transport of the shared agent-creation flow over the management API.
 *
 * Creation is *one* flow in this repository:
 * `@sdkwork/agents-pc-agent-authoring/creation`. The console mounts it against
 * the app-api service (its wrapper in `@sdkwork/agents-pc-agents` binds that
 * default); the admin surface mounts the same component against `ai.agents` by
 * supplying these services. The mapping itself lives in
 * `agentManagedCreationModel.ts`; this module only binds the identity rule and
 * the three I/O ports the flow needs.
 */

import {
  createAgentBusinessId,
  type AgentCreationServices,
} from '@sdkwork/agents-pc-agent-authoring/creation';
import { uploadAgentArchive } from '@sdkwork/agents-pc-agent-authoring/archive';

import {
  agentConfigFromManagedAgent,
  buildManagedAgentCreateRequest,
  buildManagedAgentUpdateRequest,
} from './agentManagedCreationModel.ts';
import {
  createManagedAgent,
  retrieveManagedAgent,
  updateManagedAgent,
} from './agentsAdminService.ts';

export * from './agentManagedCreationModel.ts';

/**
 * Creation services backed by the management API.
 *
 * Mount the shared `AgentCreationFlow` with these services to get the console's
 * creation flow over `ai.agents` instead of the app-api surface.
 */
export function managedAgentCreationServices(): AgentCreationServices {
  return {
    createAgent: async (config) =>
      agentConfigFromManagedAgent(
        await createManagedAgent(
          buildManagedAgentCreateRequest(
            config,
            // Same grammar as the console's service: one authority for identity.
            config.id?.trim() || createAgentBusinessId(config.name),
          ),
        ),
      ),
    updateAgent: async (agentId, patch) => {
      // Read-modify-write: the flow's patches are narrow, while the management
      // update replaces the manifest and profile it receives.
      const current = await retrieveManagedAgent(agentId);
      return agentConfigFromManagedAgent(
        await updateManagedAgent(agentId, buildManagedAgentUpdateRequest(current, patch)),
      );
    },
    // The shared upload owns the Drive call and the single SHA-256 pass; the
    // flow merges the engine-specific archive base afterwards.
    uploadPackage: (input) => uploadAgentArchive(input),
  };
}
