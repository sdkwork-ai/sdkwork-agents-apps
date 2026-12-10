import {
  createClient,
  type SdkworkMcpAppClient as GeneratedMcpAppClient,
  type SdkworkAppConfig,
} from "@sdkwork/mcp-app-sdk";
import { resolveBaseUrl, readRuntimeEnv } from "@sdkwork/sdk-common";
import type { Interceptors } from "@sdkwork/sdk-common";

import {
  createSdkworkChatRequestContextInterceptors,
  getSdkworkChatGlobalTokenManager,
  readAppSdkSessionTokens,
  resolveAppSdkAccessToken,
  resolveAppSdkAuthToken,
  type SdkworkChatSession,
} from "../session/session";

export type SdkworkMcpAppClient = GeneratedMcpAppClient;
export type SdkworkMcpAppClientConfig = SdkworkAppConfig & {
  interceptors?: Interceptors;
};

let mcpAppSdkClient: SdkworkMcpAppClient | null = null;

export function resolveMcpAppSdkBaseUrl(): string {
  // Single shared base-url key; the matching API host is chosen from the
  // current page's environment+brand. This SDK client expects a bare origin.
  return resolveBaseUrl({ envKey: "SDKWORK_API_BASE_URL" }).url;
}

export function isMcpAppSdkConfigured(): boolean {
  // The shared base-url key drives availability: configured (non-empty) means
  // the MCP app SDK surface is enabled.
  return resolveBaseUrl({ envKey: "SDKWORK_API_BASE_URL" }).reason !== "empty";
}

export function createMcpAppSdkClientConfig(
  session?: SdkworkChatSession | null,
): SdkworkMcpAppClientConfig {
  const baseUrl = resolveMcpAppSdkBaseUrl();

  const currentSession = session ?? readAppSdkSessionTokens();
  const envAccessToken = readRuntimeEnv("SDKWORK_ACCESS_TOKEN");

  return {
    baseUrl,
    accessToken: resolveAppSdkAccessToken(currentSession) ?? envAccessToken,
    authToken: resolveAppSdkAuthToken(currentSession),
    interceptors: createSdkworkChatRequestContextInterceptors(
      () => readAppSdkSessionTokens() ?? currentSession,
    ),
    platform: "h5",
    tokenManager: getSdkworkChatGlobalTokenManager(),
  };
}

export function initMcpAppSdkClient(
  config: SdkworkMcpAppClientConfig = createMcpAppSdkClientConfig(),
): SdkworkMcpAppClient {
  mcpAppSdkClient = createClient(config);
  return mcpAppSdkClient;
}

export function getMcpAppSdkClient(): SdkworkMcpAppClient {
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
