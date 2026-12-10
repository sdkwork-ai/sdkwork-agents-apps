export interface SkillCategory {
  readonly code: string;
  readonly name: string;
}

export interface SkillCard {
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

export interface SkillCatalogRequest {
  readonly query?: string;
  readonly categoryCode?: string;
  readonly cursor?: string;
  readonly pageSize?: number;
}

export interface SkillCatalogPage {
  readonly items: readonly SkillCard[];
  readonly nextCursor?: string;
  readonly hasMore: boolean;
}
