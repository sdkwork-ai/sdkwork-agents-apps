/**
 * Re-export of the shared agent taxonomy.
 *
 * The seeded two-level taxonomy is the same data the admin surface maps its live
 * category catalog onto, so it lives in
 * `@sdkwork/agents-pc-agent-authoring` and this module keeps the app package's
 * historical import path working.
 */
export {
  AGENT_CATEGORY_TAXONOMY,
  agentCategoryLabel,
  isAgentCategoryCode,
  listAgentCategoryLeaves,
  type AgentCategoryLeaf,
  type AgentCategoryNode,
} from '@sdkwork/agents-pc-agent-authoring';
