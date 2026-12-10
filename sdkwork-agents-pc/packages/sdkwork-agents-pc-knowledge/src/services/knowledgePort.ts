import type {
  KnowledgeCatalogItem,
  KnowledgeCatalogPage,
  KnowledgeCatalogRequest,
} from "../types";

/**
 * Transport port for the knowledge market catalog.
 *
 * The application root composes the knowledgebase App SDK and injects this
 * port. A root without the transport reports that fact instead of fabricating
 * catalog entries (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 8).
 */
export interface KnowledgeCatalogPort {
  list(request: KnowledgeCatalogRequest): Promise<KnowledgeCatalogPage>;
  setSubscribed(listingId: string, subscribed: boolean): Promise<void>;
}

let knowledgeCatalogPort: KnowledgeCatalogPort | null = null;

export function configureKnowledgeCatalogPort(port: KnowledgeCatalogPort | null): void {
  knowledgeCatalogPort = port;
}

export function getKnowledgeCatalogPort(): KnowledgeCatalogPort {
  if (!knowledgeCatalogPort) {
    throw new Error("Knowledge catalog transport is not composed for this client root.");
  }
  return knowledgeCatalogPort;
}

export function isKnowledgeCatalogPortConfigured(): boolean {
  return knowledgeCatalogPort !== null;
}

export function resetKnowledgeCatalogPort(): void {
  knowledgeCatalogPort = null;
}

export type { KnowledgeCatalogItem };
