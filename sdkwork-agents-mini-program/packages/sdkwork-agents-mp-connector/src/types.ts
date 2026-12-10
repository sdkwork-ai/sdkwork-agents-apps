/**
 * MCP connector catalog view models for the Agents mini program.
 *
 * The API DTOs stay generator-owned (`@sdkwork/mcp-app-sdk`); this file owns only
 * the projection the connector browse page renders, mirroring the H5 and Flutter
 * roots (`specs/discovery-capabilities.spec.json`).
 */

export interface AgentsMpConnectorCategory {
  readonly code: string;
  readonly name: string;
}

export interface AgentsMpConnectorServer {
  readonly serverKey: string;
  readonly serverName: string;
  readonly transport: string;
  readonly url?: string;
}

export interface AgentsMpConnectorCard {
  readonly id: string;
  readonly entryKey: string;
  readonly name: string;
  readonly vendor?: string;
  readonly categoryCode?: string;
  readonly categoryName?: string;
  readonly summary: string;
  readonly tags: readonly string[];
  readonly featured: boolean;
  readonly transport?: string;
}

export interface AgentsMpConnectorDetail extends AgentsMpConnectorCard {
  readonly description?: string;
  readonly homepage?: string;
  readonly servers: readonly AgentsMpConnectorServer[];
  readonly promptCount: number;
}

export interface AgentsMpConnectorRequest {
  readonly query?: string;
  readonly categoryCode?: string;
  readonly cursor?: string;
  readonly pageSize?: number;
}

export interface AgentsMpConnectorPage {
  readonly items: readonly AgentsMpConnectorCard[];
  readonly nextCursor?: string;
  readonly hasMore: boolean;
}
