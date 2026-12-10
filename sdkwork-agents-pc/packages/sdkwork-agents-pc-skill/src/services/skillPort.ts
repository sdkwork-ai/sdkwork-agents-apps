import type {
  SkillCard,
  SkillCatalogPage,
  SkillCatalogRequest,
  SkillCategory,
} from "../types";

/**
 * Transport port for the skills marketplace.
 *
 * The application root composes the skills App SDK and injects this port; the
 * capability package never builds transport.
 */
export interface SkillCatalogPort {
  listCategories(): Promise<readonly SkillCategory[]>;
  list(request: SkillCatalogRequest): Promise<SkillCatalogPage>;
}

let skillCatalogPort: SkillCatalogPort | null = null;

export function configureSkillCatalogPort(port: SkillCatalogPort | null): void {
  skillCatalogPort = port;
}

export function getSkillCatalogPort(): SkillCatalogPort {
  if (!skillCatalogPort) {
    throw new Error("Skill catalog transport is not composed for this client root.");
  }
  return skillCatalogPort;
}

export function isSkillCatalogPortConfigured(): boolean {
  return skillCatalogPort !== null;
}

export function resetSkillCatalogPort(): void {
  skillCatalogPort = null;
}

export type { SkillCard };
