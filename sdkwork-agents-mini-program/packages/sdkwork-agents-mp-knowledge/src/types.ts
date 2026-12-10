/**
 * Knowledge discovery view models for the Agents mini program.
 *
 * The API DTOs stay generator-owned (`@sdkwork/knowledgebase-app-sdk`); this
 * file owns only the projection the knowledge browse page renders, mirroring the
 * H5 and Flutter roots (`specs/discovery-capabilities.spec.json`).
 */

/** One knowledge market listing rendered by the discovery surface. */
export interface AgentsMpKnowledgeItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly author?: string;
  readonly tags: readonly string[];
  readonly subscriberCount?: number;
  readonly documentCount?: number;
  readonly subscribed: boolean;
}

export interface AgentsMpKnowledgeRequest {
  readonly query?: string;
  readonly cursor?: string;
  readonly pageSize?: number;
}

export interface AgentsMpKnowledgePage {
  readonly items: readonly AgentsMpKnowledgeItem[];
  readonly nextCursor?: string;
  readonly hasMore: boolean;
}
