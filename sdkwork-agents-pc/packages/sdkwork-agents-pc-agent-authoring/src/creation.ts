/**
 * Creation entry of the shared authoring module.
 *
 * Hosts mount these components with their own persistence ports:
 * `@sdkwork/agents-pc-agents` binds `ai.agents` on the app-api for the user
 * console, `@sdkwork/agents-pc-admin` binds the backend-api admin transport and
 * the dedicated visibility surface. Neither surface renders its own copy of the
 * form, and this entry carries no SDK client or transport default.
 *
 * Overlay primitives (modal shell, toast sink) are **not** re-exported here:
 * they are domain-neutral and owned by `@sdkwork/agents-pc-commons`, so chat and
 * admin surfaces use them without depending on agent authoring.
 */

export { AgentBasicInfoDialog, type AgentBasicInfoDialogProps } from './AgentBasicInfoDialog';
export { AgentCreationFlow, type AgentCreationFlowProps } from './AgentCreationFlow';
export { AgentPackageUpload, type AgentPackageUploadProps } from './AgentPackageUpload';

export * from './agentAuthoringModel';
export * from './agentBusinessIdentity';
export * from './agentCreationModel';
export * from './agentRoleCatalog';
export * from './agentTaxonomy';
export * from './agentVisibility';
export * from './localExpertPackage';

/**
 * Delivery-shape and runtime descriptors re-exported so a host can render the
 * create step without also depending on `agents-pc-core` directly.
 */
export {
  CONVERSATION_RUNTIME,
  DEFAULT_LOCAL_AGENT_ENGINE_ID,
  HARNESS_RUNTIME_PROTOCOL,
  LOCAL_AGENT_ENGINES,
  buildConversationRuntime,
  buildLocalArchiveDistribution,
  buildLocalExecutionRuntime,
  findLocalAgentEngine,
  isAgentArchiveDistribution,
  type AgentArchiveDistribution,
  type AgentDistribution,
  type AgentKind,
  type AgentRuntimeDescriptor,
  type LocalAgentEngine,
} from '@sdkwork/agents-pc-core/domain/agentRuntimeCatalog';
