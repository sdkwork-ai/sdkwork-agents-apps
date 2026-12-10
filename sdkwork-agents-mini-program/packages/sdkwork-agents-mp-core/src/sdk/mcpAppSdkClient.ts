import {
  createClient,
  type SdkworkMcpAppClient as GeneratedMcpAppClient,
  type SdkworkAppConfig,
} from "@sdkwork/mcp-app-sdk";

import {
  readAppSdkSessionTokens,
  resolveAppSdkAccessToken,
  resolveAppSdkAuthToken,
  type SdkworkAgentsMpSession,
} from "../session/session";
import { resolveAgentsAppSdkBaseUrl } from "./agentsAppSdkClient";

export type SdkworkAgentsMpMcpAppClient = GeneratedMcpAppClient;
export type SdkworkAgentsMpMcpAppClientConfig = SdkworkAppConfig;

let mcpAppSdkClient: SdkworkAgentsMpMcpAppClient | null = null;

/**
 * Availability probe for the MCP App SDK surface.
 *
 * Shares the one configured app-api ingress with the Agents app API; an
 * unconfigured ingress means the connector catalog transport is not composed.
 */
export function isMcpAppSdkConfigured(): boolean {
  try {
    resolveAgentsAppSdkBaseUrl();
    return true;
  } catch {
    return false;
  }
}

export function createMcpAppSdkClientConfig(
  session?: SdkworkAgentsMpSession | null,
): SdkworkAgentsMpMcpAppClientConfig {
  const currentSession = session ?? readAppSdkSessionTokens();
  return {
    // One shared app-api ingress: the MCP app API is same-origin with the
    // Agents app API on the standalone gateway.
    baseUrl: resolveAgentsAppSdkBaseUrl(),
    accessToken: resolveAppSdkAccessToken(currentSession),
    authToken: resolveAppSdkAuthToken(currentSession),
    platform: "mini-program",
  };
}

export function initMcpAppSdkClient(
  config: SdkworkAgentsMpMcpAppClientConfig = createMcpAppSdkClientConfig(),
): SdkworkAgentsMpMcpAppClient {
  mcpAppSdkClient = createClient(config);
  return mcpAppSdkClient;
}

export function getMcpAppSdkClient(): SdkworkAgentsMpMcpAppClient {
  return mcpAppSdkClient ?? initMcpAppSdkClient();
}

export function resetMcpAppSdkClient(): void {
  mcpAppSdkClient = null;
}

export type {
  McpCatalogEntryRecord,
  McpCatalogServerRecord,
  McpServerCategoryRecord,
} from "@sdkwork/mcp-app-sdk";
