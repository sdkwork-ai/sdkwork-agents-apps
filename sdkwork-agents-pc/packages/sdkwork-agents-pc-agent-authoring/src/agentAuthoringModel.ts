/**
 * Surface-neutral agent record the authoring flow exchanges with a host
 * transport.
 *
 * The app surface persists `AgentConfig` through `ai.agents` on the app-api, the
 * admin surface persists a managed record projection through the same resource
 * on the backend-api. Both satisfy this structural shape, so the shared
 * authoring package never imports either surface's domain model — that is what
 * keeps the module consumable by both without a surface dependency.
 */

import type { AgentDistribution, AgentKind } from '@sdkwork/agents-pc-core/domain/agentRuntimeCatalog';

import type { AgentVisibilityScope } from './agentVisibility';

export interface AgentAuthoringConfig {
  /** Persisted agent id (`agent.<surface>.<slug>.<uuid>`); absent while drafting. */
  id?: string;
  name: string;
  description: string;
  avatar?: string;
  type: 'normal' | 'independent';
  visibility?: AgentVisibilityScope;
  /** Professional leaf category code (`ai_agent_category.category_code`). */
  categoryId?: string;
  agentKind?: AgentKind;
  /** Harness engine for a local agent; ignored for conversation agents. */
  runtimeEngine?: string;
  /** Archive distribution descriptor of a locally installed agent. */
  distribution?: AgentDistribution;
  /** Server lifecycle status (`draft`, `active`, `disabled`, `archived`). */
  status?: string;
  implementationType?: string;
  implementationKind?: string;
  /** IAM role codes allowed to see and run the agent; empty means every role. */
  allowedRoleCodes?: string[];
  // Editor defaults the creation flow seeds a new record with. They stay
  // optional here so a transport may ignore them.
  model?: string;
  temperature?: number;
  memoryEnabled?: boolean;
  memorySpaceId?: string;
  suggestedPrompts?: string[];
  systemPrompt?: string;
  knowledgeBaseIds?: string[];
  knowledgeTopK?: number;
  knowledgeMinScore?: number;
  toolIds?: string[];
  skillIds?: string[];
  mcpServerKeys?: string[];
  voiceIds?: string[];
  welcomeMessage?: string;
  debugMode?: boolean;
  jsonMode?: boolean;
  executionRoute?: 'in_process' | 'cloud' | 'host';
}
