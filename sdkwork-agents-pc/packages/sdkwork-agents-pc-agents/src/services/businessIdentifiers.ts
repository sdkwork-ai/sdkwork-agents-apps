import { uuid } from '@sdkwork/utils/id';

/**
 * Execution-scoped identifiers of the chat/runtime surfaces.
 *
 * Agent *business* identity (`createAgentBusinessId`) is part of the shared
 * authoring contract and is re-exported from
 * `@sdkwork/agents-pc-agent-authoring`; this module only owns the execution ids
 * the app surface mints for preview and prompt-optimization calls.
 */

export { createAgentBusinessId } from '@sdkwork/agents-pc-agent-authoring';

export function createAgentExecutionId(operation: 'preview' | 'prompt'): string {
  return `execution.pc.agent.${operation}.${uuid().toLowerCase()}`;
}
