import {
  createClient,
  type SdkworkKnowledgebaseAppClient as GeneratedKnowledgebaseAppClient,
  type SdkworkAppConfig,
} from "@sdkwork/knowledgebase-app-sdk";

import {
  readAppSdkSessionTokens,
  resolveAppSdkAccessToken,
  resolveAppSdkAuthToken,
  type SdkworkAgentsMpSession,
} from "../session/session";
import { resolveAgentsAppSdkBaseUrl } from "./agentsAppSdkClient";

export type SdkworkAgentsMpKnowledgebaseAppClient = GeneratedKnowledgebaseAppClient;
export type SdkworkAgentsMpKnowledgebaseAppClientConfig = SdkworkAppConfig;

let knowledgebaseAppSdkClient: SdkworkAgentsMpKnowledgebaseAppClient | null = null;

/**
 * Availability probe for the knowledgebase App SDK surface.
 *
 * The mini program composes one app-api ingress; when no base URL has been
 * configured the knowledgebase transport is not composed and the capability
 * surface reports that fact instead of inventing catalog data
 * (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 8).
 */
export function isKnowledgebaseAppSdkConfigured(): boolean {
  try {
    resolveAgentsAppSdkBaseUrl();
    return true;
  } catch {
    return false;
  }
}

export function createKnowledgebaseAppSdkClientConfig(
  session?: SdkworkAgentsMpSession | null,
): SdkworkAgentsMpKnowledgebaseAppClientConfig {
  const currentSession = session ?? readAppSdkSessionTokens();
  return {
    // One shared app-api ingress: the knowledgebase app API is same-origin with
    // the Agents app API on the standalone gateway.
    baseUrl: resolveAgentsAppSdkBaseUrl(),
    accessToken: resolveAppSdkAccessToken(currentSession),
    authToken: resolveAppSdkAuthToken(currentSession),
    platform: "mini-program",
  };
}

export function initKnowledgebaseAppSdkClient(
  config: SdkworkAgentsMpKnowledgebaseAppClientConfig = createKnowledgebaseAppSdkClientConfig(),
): SdkworkAgentsMpKnowledgebaseAppClient {
  knowledgebaseAppSdkClient = createClient(config);
  return knowledgebaseAppSdkClient;
}

export function getKnowledgebaseAppSdkClient(): SdkworkAgentsMpKnowledgebaseAppClient {
  return knowledgebaseAppSdkClient ?? initKnowledgebaseAppSdkClient();
}

export function resetKnowledgebaseAppSdkClient(): void {
  knowledgebaseAppSdkClient = null;
}

export type { KnowledgeMarketCatalogItem } from "@sdkwork/knowledgebase-app-sdk";
