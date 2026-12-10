export interface ExpertDivision {
  readonly code: string;
  readonly name: string;
  readonly nameEn: string;
  readonly expertCount: number;
}

export interface ExpertCard {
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

export interface ExpertDetail extends ExpertCard {
  readonly persona: string;
}

export interface ExpertCatalogRequest {
  readonly query?: string;
  readonly divisionCode?: string;
  readonly cursor?: string;
  readonly pageSize?: number;
}

export interface ExpertCatalogPage {
  readonly items: readonly ExpertCard[];
  readonly nextCursor?: string;
  readonly hasMore: boolean;
}
