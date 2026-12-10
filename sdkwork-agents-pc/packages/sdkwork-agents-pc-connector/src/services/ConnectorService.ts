import type {
  ConnectorCatalogPage,
  ConnectorCatalogRequest,
  ConnectorCategory,
  ConnectorDetail,
} from "../types";
import {
  getConnectorCatalogPort,
  isConnectorCatalogPortConfigured,
} from "./connectorPort";

export type ConnectorCatalogResult =
  | { readonly availability: "available"; readonly page: ConnectorCatalogPage }
  | { readonly availability: "unavailable"; readonly reason: "transport-not-composed" };

export class ConnectorService {
  static async listCategories(): Promise<readonly ConnectorCategory[]> {
    if (!isConnectorCatalogPortConfigured()) {
      return [];
    }
    return getConnectorCatalogPort().listCategories();
  }

  static async list(request: ConnectorCatalogRequest): Promise<ConnectorCatalogResult> {
    if (!isConnectorCatalogPortConfigured()) {
      return { availability: "unavailable", reason: "transport-not-composed" };
    }
    return { availability: "available", page: await getConnectorCatalogPort().list(request) };
  }

  static async retrieve(entryKey: string): Promise<ConnectorDetail> {
    if (!isConnectorCatalogPortConfigured()) {
      throw new Error("Connector catalog transport is not composed for this client root.");
    }
    return getConnectorCatalogPort().retrieve(entryKey);
  }
}
