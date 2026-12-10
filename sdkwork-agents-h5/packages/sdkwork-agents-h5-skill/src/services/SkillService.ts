import type { SkillCatalogPage, SkillCatalogRequest, SkillCategory } from "../types";
import { getSkillCatalogPort, isSkillCatalogPortConfigured } from "./skillPort";

export type SkillCatalogResult =
  | { readonly availability: "available"; readonly page: SkillCatalogPage }
  | { readonly availability: "unavailable"; readonly reason: "transport-not-composed" };

export class SkillService {
  static async listCategories(): Promise<readonly SkillCategory[]> {
    if (!isSkillCatalogPortConfigured()) {
      return [];
    }
    return getSkillCatalogPort().listCategories();
  }

  static async list(request: SkillCatalogRequest): Promise<SkillCatalogResult> {
    if (!isSkillCatalogPortConfigured()) {
      return { availability: "unavailable", reason: "transport-not-composed" };
    }
    return { availability: "available", page: await getSkillCatalogPort().list(request) };
  }
}
