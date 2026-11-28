/**
 * Creation entry of the app-surface Agents package.
 *
 * The implementation is the shared authoring module
 * (`@sdkwork/agents-pc-agent-authoring/creation`), so the user console and the
 * admin surface render one form. This entry re-exports it and binds the
 * console's app-api persistence default through the local wrapper, which keeps
 * this package's `services`-optional contract for embedding hosts.
 */

export * from '@sdkwork/agents-pc-agent-authoring/creation';

export { AgentCreationFlow, type AgentCreationFlowProps } from './AgentCreationFlow';
