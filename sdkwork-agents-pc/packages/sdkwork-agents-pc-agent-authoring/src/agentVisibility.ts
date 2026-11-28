/**
 * Agent authoring visibility vocabulary.
 *
 * The *values* are wire-identical to the agents backend/app contracts
 * (`private` / `organization` / `tenant` / `public`). They live here so the
 * authoring package and every governance surface order and default them the
 * same way instead of re-declaring the union per surface.
 */

export type AgentVisibilityScope = 'private' | 'organization' | 'tenant' | 'public';

/** Scopes in widening order; a UI selector renders them in this sequence. */
export const AGENT_VISIBILITY_SCOPES: readonly AgentVisibilityScope[] = [
  'private',
  'organization',
  'tenant',
  'public',
];

/**
 * Scope a newly authored agent starts with.
 *
 * Matching the app (user console) default keeps creation non-governing: an
 * operator grants reachability from the dedicated visibility surface, so a new
 * catalog record is never tenant-wide before anyone decided it should be.
 */
export const DEFAULT_AGENT_VISIBILITY: AgentVisibilityScope = 'private';

/** True when a wire value is one of {@link AGENT_VISIBILITY_SCOPES}. */
export function isAgentVisibilityScope(value: unknown): value is AgentVisibilityScope {
  return (
    value === 'private'
    || value === 'organization'
    || value === 'tenant'
    || value === 'public'
  );
}
