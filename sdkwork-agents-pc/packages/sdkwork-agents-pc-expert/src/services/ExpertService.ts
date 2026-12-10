import type {
  ExpertCatalogPage,
  ExpertCatalogRequest,
  ExpertDetail,
  ExpertDivision,
} from "../types";
import { getExpertCatalogPort, isExpertCatalogPortConfigured } from "./expertPort";

export type ExpertCatalogResult =
  | { readonly availability: "available"; readonly page: ExpertCatalogPage }
  | { readonly availability: "unavailable"; readonly reason: "transport-not-composed" };

export class ExpertService {
  static async listDivisions(): Promise<readonly ExpertDivision[]> {
    if (!isExpertCatalogPortConfigured()) {
      return [];
    }
    return getExpertCatalogPort().listDivisions();
  }

  static async list(request: ExpertCatalogRequest): Promise<ExpertCatalogResult> {
    if (!isExpertCatalogPortConfigured()) {
      return { availability: "unavailable", reason: "transport-not-composed" };
    }
    return { availability: "available", page: await getExpertCatalogPort().listExperts(request) };
  }

  static async retrieve(slug: string): Promise<ExpertDetail> {
    if (!isExpertCatalogPortConfigured()) {
      throw new Error("Expert catalog transport is not composed for this client root.");
    }
    return getExpertCatalogPort().retrieveExpert(slug);
  }
}
