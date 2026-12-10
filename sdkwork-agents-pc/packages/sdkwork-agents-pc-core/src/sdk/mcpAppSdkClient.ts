import {
  createClient,
  type SdkworkMcpAppClient as GeneratedMcpAppClient,
  type SdkworkAppConfig,
} from "@sdkwork/mcp-app-sdk";
import type { Interceptors } from "@sdkwork/sdk-common";

import {
  createSdkworkChatRequestContextInterceptors,
  getSdkworkChatGlobalTokenManager,
  readAppSdkSessionTokens,
  resolveAppSdkAccessToken,
  resolveAppSdkAuthToken,
  type SdkworkChatSession,
} from "../session/session";
import { resolveAgentsAppSdkBaseUrl } from "./agentsAppSdkClient";
import { readRuntimeEnv } from "./runtimeEnv";

export type SdkworkMcpAppClient = GeneratedMcpAppClient;
export type SdkworkMcpAppClientConfig = SdkworkAppConfig & {
  interceptors?: Interceptors;
};

const APP_API_SUFFIX = "/app/v3/api";

let mcpAppSdkClient: SdkworkMcpAppClient | null = null;
let mcpAppSdkClientProvider: (() => SdkworkMcpAppClient) | null = null;

export function configureMcpAppSdkClientProvider(
  provider: () => SdkworkMcpAppClient,
): void {
  mcpAppSdkClientProvider = provider;
  mcpAppSdkClient = null;
}

function normalizeGeneratedSdkBaseUrl(baseUrl: string): string {
  const normalized = baseUrl.replace(/\/+$/u, "");
  if (normalized.endsWith(APP_API_SUFFIX)) {
    return normalized.slice(0, -APP_API_SUFFIX.length) || normalized;
  }
  return normalized;
}

export function resolveMcpAppSdkBaseUrl(): string | null {
  const fromEnv = readRuntimeEnv("VITE_SDKWORK_AGENTS_PC_MCP_APP_API_BASE_URL")
    ?? readRuntimeEnv("VITE_SDKWORK_AGENTS_PLATFORM_API_GATEWAY_HTTP_URL");
  if (fromEnv) return fromEnv;
  // Gateway-routed deployments serve every app API under the same origin as
  // the Agents API; reuse the Agents fallback chain so the MCP client works
  // without its own explicit VITE_ override.
  return resolveAgentsAppSdkBaseUrl();
}

export function isMcpAppSdkConfigured(): boolean {
  return resolveMcpAppSdkBaseUrl() !== null;
}

export function createMcpAppSdkClientConfig(
  session?: SdkworkChatSession | null,
): SdkworkMcpAppClientConfig {
  const baseUrl = resolveMcpAppSdkBaseUrl();
  if (!baseUrl) {
    throw new Error("mcp app SDK base URL is not configured");
  }

  const currentSession = session ?? readAppSdkSessionTokens();
  const envAccessToken = readRuntimeEnv("SDKWORK_ACCESS_TOKEN");

  return {
    baseUrl: normalizeGeneratedSdkBaseUrl(baseUrl),
    accessToken: resolveAppSdkAccessToken(currentSession) ?? envAccessToken,
    authToken: resolveAppSdkAuthToken(currentSession),
    interceptors: createSdkworkChatRequestContextInterceptors(
      () => readAppSdkSessionTokens() ?? currentSession,
    ),
    platform: "pc",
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
  if (mcpAppSdkClientProvider) {
    return mcpAppSdkClientProvider();
  }
  return mcpAppSdkClient ?? initMcpAppSdkClient();
}

export function resetMcpAppSdkClient(): void {
  mcpAppSdkClient = null;
  mcpAppSdkClientProvider = null;
}

export type {
  McpCatalogEntryRecord,
  McpCatalogServerRecord,
  McpServerCategoryRecord,
} from "@sdkwork/mcp-app-sdk";
