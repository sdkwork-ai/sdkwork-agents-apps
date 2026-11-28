/**
 * App-api persistence ports of the shared agent-creation flow.
 *
 * The flow itself (`@sdkwork/agents-pc-agent-authoring/creation`) is
 * transport-agnostic; this module is the user-console binding: `ai.agents` on
 * the app-api plus the shared archive upload. The admin surface binds the same
 * port to the backend-api instead, which is why the flow has no default.
 */

import type { AgentCreationServices } from '@sdkwork/agents-pc-agent-authoring/creation';
import { uploadAgentArchive } from '@sdkwork/agents-pc-agent-authoring/archive';

import { agentService } from './AgentService';

/**
 * Builds the console's creation ports.
 *
 * Call once per host (or use {@link CONSOLE_AGENT_CREATION_SERVICES}); the
 * returned functions are stateless and safe to share.
 */
export function createConsoleAgentCreationServices(): AgentCreationServices {
  return {
    createAgent: (config) => agentService.createAgent(config),
    updateAgent: (id, patch) => agentService.updateAgent(id, patch),
    // The shared upload owns the Drive call and the single SHA-256 pass.
    uploadPackage: (input) => uploadAgentArchive(input),
  };
}

/** Stable console binding for hosts that mount the creation flow more than once. */
export const CONSOLE_AGENT_CREATION_SERVICES: AgentCreationServices =
  createConsoleAgentCreationServices();
