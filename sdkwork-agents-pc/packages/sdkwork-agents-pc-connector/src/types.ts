export interface ConnectorCategory {
  readonly code: string;
  readonly name: string;
}

export interface ConnectorServer {
  readonly serverKey: string;
  readonly serverName: string;
  readonly transport: string;
  readonly url?: string;
}

export interface ConnectorCard {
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

export interface ConnectorDetail extends ConnectorCard {
  readonly description?: string;
  readonly homepage?: string;
  readonly servers: readonly ConnectorServer[];
  readonly promptCount: number;
}

export interface ConnectorCatalogRequest {
  readonly query?: string;
  readonly categoryCode?: string;
  readonly cursor?: string;
  readonly pageSize?: number;
}

export interface ConnectorCatalogPage {
  readonly items: readonly ConnectorCard[];
  readonly nextCursor?: string;
  readonly hasMore: boolean;
}
