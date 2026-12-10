import type {
  ExpertCatalogPage,
  ExpertCatalogRequest,
  ExpertDetail,
  ExpertDivision,
} from "../types";

/**
 * Transport port for the expert catalog.
 *
 * The application root composes the Agents App SDK expert read contract and
 * injects this port; the capability package never builds transport.
 */
export interface ExpertCatalogPort {
  listDivisions(): Promise<readonly ExpertDivision[]>;
  listExperts(request: ExpertCatalogRequest): Promise<ExpertCatalogPage>;
  retrieveExpert(slug: string): Promise<ExpertDetail>;
}

let expertCatalogPort: ExpertCatalogPort | null = null;

export function configureExpertCatalogPort(port: ExpertCatalogPort | null): void {
  expertCatalogPort = port;
}

export function getExpertCatalogPort(): ExpertCatalogPort {
  if (!expertCatalogPort) {
    throw new Error("Expert catalog transport is not composed for this client root.");
  }
  return expertCatalogPort;
}

export function isExpertCatalogPortConfigured(): boolean {
  return expertCatalogPort !== null;
}

export function resetExpertCatalogPort(): void {
  expertCatalogPort = null;
}
