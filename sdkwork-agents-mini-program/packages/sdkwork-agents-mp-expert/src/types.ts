/**
 * Expert discovery view models for the Agents mini program.
 *
 * The API DTOs stay generator-owned (`@sdkwork/agents-app-sdk`); this file owns
 * only the projection the expert browse page renders, mirroring the H5 and
 * Flutter roots (`specs/discovery-capabilities.spec.json`).
 */

export interface AgentsMpExpertDivision {
  readonly code: string;
  readonly name: string;
  readonly nameEn: string;
  readonly expertCount: number;
}

export interface AgentsMpExpertCard {
  readonly slug: string;
  readonly agentId: string;
  readonly name: string;
  readonly nameEn: string;
  readonly description: string;
  readonly descriptionEn: string;
  readonly emoji: string;
  readonly divisionCode: string;
  readonly tags: readonly string[];
}

export interface AgentsMpExpertDetail extends AgentsMpExpertCard {
  readonly persona: string;
}

export interface AgentsMpExpertRequest {
  readonly query?: string;
  readonly divisionCode?: string;
  readonly cursor?: string;
  readonly pageSize?: number;
}

export interface AgentsMpExpertPage {
  readonly items: readonly AgentsMpExpertCard[];
  readonly nextCursor?: string;
  readonly hasMore: boolean;
}
