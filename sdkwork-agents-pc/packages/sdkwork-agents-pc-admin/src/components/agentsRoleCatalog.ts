/**
 * Re-export of the shared assignable-role catalog.
 *
 * The role *codes* an agent may be assigned are business knowledge shared with
 * every other authoring surface, so they live in
 * `@sdkwork/agents-pc-agent-authoring`. The admin surface localizes their
 * labels from its own copy bundle (`copy.roles.labels`), which is why this
 * module only keeps the historical import path working.
 */
export {
  AGENT_ASSIGNABLE_ROLE_CODES,
  AGENT_ASSIGNABLE_ROLES,
  normalizeAllowedRoleCodes,
  type AgentAssignableRole,
} from '@sdkwork/agents-pc-agent-authoring';
