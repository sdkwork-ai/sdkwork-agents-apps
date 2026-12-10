/** One knowledge market listing rendered by the discovery surface. */
export interface KnowledgeCatalogItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly author?: string;
  readonly tags: readonly string[];
  readonly subscriberCount?: number;
  readonly documentCount?: number;
  readonly subscribed: boolean;
}

export interface KnowledgeCatalogRequest {
  readonly query?: string;
  readonly cursor?: string;
  readonly pageSize?: number;
}

export interface KnowledgeCatalogPage {
  readonly items: readonly KnowledgeCatalogItem[];
  readonly nextCursor?: string;
  readonly hasMore: boolean;
}
