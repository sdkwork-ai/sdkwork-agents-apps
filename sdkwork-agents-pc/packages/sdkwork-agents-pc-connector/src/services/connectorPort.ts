import type {
  ConnectorCard,
  ConnectorCatalogPage,
  ConnectorCatalogRequest,
  ConnectorCategory,
  ConnectorDetail,
} from "../types";

/**
 * Transport port for the MCP connector marketplace.
 *
 * The application root composes the MCP App SDK and injects this port; the
 * capability package never builds transport.
 */
export interface ConnectorCatalogPort {
  listCategories(): Promise<readonly ConnectorCategory[]>;
  list(request: ConnectorCatalogRequest): Promise<ConnectorCatalogPage>;
  retrieve(entryKey: string): Promise<ConnectorDetail>;
}

let connectorCatalogPort: ConnectorCatalogPort | null = null;

export function configureConnectorCatalogPort(port: ConnectorCatalogPort | null): void {
  connectorCatalogPort = port;
}

export function getConnectorCatalogPort(): ConnectorCatalogPort {
  if (!connectorCatalogPort) {
    throw new Error("Connector catalog transport is not composed for this client root.");
  }
  return connectorCatalogPort;
}

export function isConnectorCatalogPortConfigured(): boolean {
  return connectorCatalogPort !== null;
}

export function resetConnectorCatalogPort(): void {
  connectorCatalogPort = null;
}

export type { ConnectorCard };
