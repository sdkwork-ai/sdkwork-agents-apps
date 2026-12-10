import type { KnowledgeCatalogPage, KnowledgeCatalogRequest } from "../types";
import {
  getKnowledgeCatalogPort,
  isKnowledgeCatalogPortConfigured,
} from "./knowledgePort";

export type KnowledgeCatalogResult =
  | { readonly availability: "available"; readonly page: KnowledgeCatalogPage }
  | { readonly availability: "unavailable"; readonly reason: "transport-not-composed" };

export class KnowledgeService {
  static async list(request: KnowledgeCatalogRequest): Promise<KnowledgeCatalogResult> {
    if (!isKnowledgeCatalogPortConfigured()) {
      return { availability: "unavailable", reason: "transport-not-composed" };
    }
    return {
      availability: "available",
      page: await getKnowledgeCatalogPort().list(request),
    };
  }

  static async setSubscribed(listingId: string, subscribed: boolean): Promise<void> {
    if (!isKnowledgeCatalogPortConfigured()) {
      throw new Error("Knowledge catalog transport is not composed for this client root.");
    }
    await getKnowledgeCatalogPort().setSubscribed(listingId, subscribed);
  }
}
