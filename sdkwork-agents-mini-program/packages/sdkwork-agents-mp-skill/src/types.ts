/**
 * Skill marketplace view models for the Agents mini program.
 *
 * The API DTOs stay generator-owned (`@sdkwork/skills-app-sdk`); this file owns
 * only the projection the skill browse page renders, mirroring the H5 and
 * Flutter roots (`specs/discovery-capabilities.spec.json`).
 */

export interface AgentsMpSkillCategory {
  readonly code: string;
  readonly name: string;
}

export interface AgentsMpSkillCard {
  readonly id: string;
  readonly skillKey: string;
  readonly name: string;
  readonly summary: string;
  readonly description?: string;
  readonly categories: readonly string[];
  readonly tags: readonly string[];
  readonly installCount?: number;
  readonly version?: string;
}

export interface AgentsMpSkillRequest {
  readonly query?: string;
  readonly categoryCode?: string;
  readonly cursor?: string;
  readonly pageSize?: number;
}

export interface AgentsMpSkillPage {
  readonly items: readonly AgentsMpSkillCard[];
  readonly nextCursor?: string;
  readonly hasMore: boolean;
}
