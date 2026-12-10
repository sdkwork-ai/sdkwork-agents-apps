import { type SdkworkAgentsMpMcpAppClient } from "@sdkwork/agents-mp-core/sdk";

import type {
  AgentsMpConnectorCard,
  AgentsMpConnectorCategory,
  AgentsMpConnectorDetail,
  AgentsMpConnectorPage,
  AgentsMpConnectorRequest,
  AgentsMpConnectorServer,
} from "../types";

/**
 * MCP connector catalog orchestration for the Agents mini program.
 *
 * The MCP App SDK client is injected by the composition root
 * (`src/bootstrap/services.ts`); this service reads the connector catalog
 * (`mcp.listCategories`, `mcp.listCatalogEntries`, `mcp.getCatalogEntry`) and
 * maps the records to the shared view model. The surface is read-only — browsing
 * a connector never mounts a server
 * (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` sections 5 and 8).
 */

const DEFAULT_PAGE_SIZE = 20;

/** Raw record shapes; kept structural because the transport DTO is generator-owned. */
export interface AgentsMpRawConnectorCategoryRecord {
  readonly category_code?: string;
  readonly name?: string;
}

export interface AgentsMpRawConnectorServerRecord {
  readonly server_key?: string;
  readonly server_name?: string;
  readonly transport?: string;
  readonly url?: string | null;
}

export interface AgentsMpRawConnectorRecord {
  readonly id?: string;
  readonly entry_key?: string;
  readonly name?: string;
  readonly vendor?: string | null;
  readonly category_code?: string | null;
  readonly category_name?: string | null;
  readonly summary?: string | null;
  readonly description?: string | null;
  readonly homepage?: string | null;
  readonly tags?: readonly string[];
  readonly featured?: boolean;
  readonly servers?: readonly AgentsMpRawConnectorServerRecord[];
  readonly prompts?: readonly unknown[];
}

export function mapAgentsMpConnectorCategory(
  record: AgentsMpRawConnectorCategoryRecord | null | undefined,
): AgentsMpConnectorCategory | null {
  if (!record || typeof record.category_code !== "string" || record.category_code.length === 0) {
    return null;
  }
  return {
    code: record.category_code,
    name:
      typeof record.name === "string" && record.name.length > 0
        ? record.name
        : record.category_code,
  };
}

export function mapAgentsMpConnectorServer(
  record: AgentsMpRawConnectorServerRecord | null | undefined,
): AgentsMpConnectorServer | null {
  if (!record || typeof record.server_key !== "string" || record.server_key.length === 0) {
    return null;
  }
  return {
    serverKey: record.server_key,
    serverName:
      typeof record.server_name === "string" && record.server_name.length > 0
        ? record.server_name
        : record.server_key,
    transport: typeof record.transport === "string" ? record.transport : "",
    ...(typeof record.url === "string" && record.url.length > 0 ? { url: record.url } : {}),
  };
}

export function mapAgentsMpConnectorCard(
  record: AgentsMpRawConnectorRecord | null | undefined,
): AgentsMpConnectorCard | null {
  if (!record || typeof record.id !== "string" || record.id.length === 0) {
    return null;
  }
  const entryKey =
    typeof record.entry_key === "string" && record.entry_key.length > 0
      ? record.entry_key
      : record.id;
  const servers = (record.servers ?? [])
    .map(mapAgentsMpConnectorServer)
    .filter((server): server is AgentsMpConnectorServer => server !== null);
  const summary =
    (typeof record.summary === "string" && record.summary) ||
    (typeof record.description === "string" && record.description) ||
    "";
  return {
    id: record.id,
    entryKey,
    name: typeof record.name === "string" && record.name.length > 0 ? record.name : entryKey,
    ...(typeof record.vendor === "string" && record.vendor.length > 0
      ? { vendor: record.vendor }
      : {}),
    ...(typeof record.category_code === "string" && record.category_code.length > 0
      ? { categoryCode: record.category_code }
      : {}),
    ...(typeof record.category_name === "string" && record.category_name.length > 0
      ? { categoryName: record.category_name }
      : {}),
    summary,
    tags: record.tags ?? [],
    featured: record.featured === true,
    ...(servers[0]?.transport ? { transport: servers[0].transport } : {}),
  };
}

export function mapAgentsMpConnectorDetail(
  record: AgentsMpRawConnectorRecord | null | undefined,
): AgentsMpConnectorDetail | null {
  const card = mapAgentsMpConnectorCard(record);
  if (!card || !record) {
    return null;
  }
  const servers = (record.servers ?? [])
    .map(mapAgentsMpConnectorServer)
    .filter((server): server is AgentsMpConnectorServer => server !== null);
  return {
    ...card,
    ...(typeof record.description === "string" && record.description.length > 0
      ? { description: record.description }
      : {}),
    ...(typeof record.homepage === "string" && record.homepage.length > 0
      ? { homepage: record.homepage }
      : {}),
    servers,
    promptCount: Array.isArray(record.prompts) ? record.prompts.length : 0,
  };
}

export function filterAgentsMpConnectors(
  connectors: readonly AgentsMpConnectorCard[],
  query: string,
): AgentsMpConnectorCard[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) {
    return [...connectors];
  }
  return connectors.filter((connector) =>
    [
      connector.name,
      connector.summary,
      connector.vendor ?? "",
      connector.categoryName ?? "",
      ...connector.tags,
    ]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
}

export interface AgentsMpConnectorService {
  /** `unavailable` means the MCP app SDK transport is not composed. */
  readonly availability: "available" | "unavailable";
  listCategories(): Promise<readonly AgentsMpConnectorCategory[]>;
  list(request?: AgentsMpConnectorRequest): Promise<AgentsMpConnectorPage>;
  retrieve(entryKey: string): Promise<AgentsMpConnectorDetail>;
}

const UNAVAILABLE_MESSAGE = "Connector catalog transport is not composed for this client root.";

export function createUnavailableAgentsMpConnectorService(): AgentsMpConnectorService {
  return {
    availability: "unavailable",
    async listCategories() {
      return [];
    },
    async list() {
      throw new Error(UNAVAILABLE_MESSAGE);
    },
    async retrieve() {
      throw new Error(UNAVAILABLE_MESSAGE);
    },
  };
}

export function createAgentsMpConnectorService(
  client: SdkworkAgentsMpMcpAppClient,
): AgentsMpConnectorService {
  return {
    availability: "available",

    async listCategories() {
      const response = await client.mcp.listCategories({ pageSize: 100 });
      return (response.items as AgentsMpRawConnectorCategoryRecord[])
        .map(mapAgentsMpConnectorCategory)
        .filter((category): category is AgentsMpConnectorCategory => category !== null);
    },

    async list(request = {}) {
      const response = await client.mcp.listCatalogEntries({
        pageSize: request.pageSize ?? DEFAULT_PAGE_SIZE,
        ...(request.cursor ? { cursor: request.cursor } : {}),
        ...(request.query?.trim() ? { q: request.query.trim() } : {}),
        ...(request.categoryCode ? { categoryCode: request.categoryCode } : {}),
      });
      const items = (response.items as AgentsMpRawConnectorRecord[])
        .map(mapAgentsMpConnectorCard)
        .filter((connector): connector is AgentsMpConnectorCard => connector !== null);
      const nextCursor = response.pageInfo?.nextCursor ?? undefined;
      return {
        items,
        ...(nextCursor ? { nextCursor } : {}),
        hasMore: response.pageInfo?.hasMore === true,
      };
    },

    async retrieve(entryKey) {
      const record = await client.mcp.getCatalogEntry(entryKey);
      const detail = mapAgentsMpConnectorDetail(record as AgentsMpRawConnectorRecord);
      if (!detail) {
        throw new Error("Connector retrieve did not return a usable catalog entry.");
      }
      return detail;
    },
  };
}
