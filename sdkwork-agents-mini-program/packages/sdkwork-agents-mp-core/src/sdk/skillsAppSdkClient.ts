import {
  createClient,
  type SdkworkAppClient as GeneratedSkillsAppClient,
  type SdkworkAppConfig,
} from "@sdkwork/skills-app-sdk";

import {
  readAppSdkSessionTokens,
  resolveAppSdkAccessToken,
  resolveAppSdkAuthToken,
  type SdkworkAgentsMpSession,
} from "../session/session";
import { resolveAgentsAppSdkBaseUrl } from "./agentsAppSdkClient";

export type SdkworkAgentsMpSkillsAppClient = GeneratedSkillsAppClient;
export type SdkworkAgentsMpSkillsAppClientConfig = SdkworkAppConfig;

let skillsAppSdkClient: SdkworkAgentsMpSkillsAppClient | null = null;

/**
 * Availability probe for the skills App SDK surface.
 *
 * Shares the one configured app-api ingress with the Agents app API; an
 * unconfigured ingress means the marketplace transport is not composed.
 */
export function isSkillsAppSdkConfigured(): boolean {
  try {
    resolveAgentsAppSdkBaseUrl();
    return true;
  } catch {
    return false;
  }
}

export function createSkillsAppSdkClientConfig(
  session?: SdkworkAgentsMpSession | null,
): SdkworkAgentsMpSkillsAppClientConfig {
  const currentSession = session ?? readAppSdkSessionTokens();
  return {
    // One shared app-api ingress: the skills app API is same-origin with the
    // Agents app API on the standalone gateway.
    baseUrl: resolveAgentsAppSdkBaseUrl(),
    accessToken: resolveAppSdkAccessToken(currentSession),
    authToken: resolveAppSdkAuthToken(currentSession),
    platform: "mini-program",
  };
}

export function initSkillsAppSdkClient(
  config: SdkworkAgentsMpSkillsAppClientConfig = createSkillsAppSdkClientConfig(),
): SdkworkAgentsMpSkillsAppClient {
  skillsAppSdkClient = createClient(config);
  return skillsAppSdkClient;
}

export function getSkillsAppSdkClient(): SdkworkAgentsMpSkillsAppClient {
  return skillsAppSdkClient ?? initSkillsAppSdkClient();
}

export function resetSkillsAppSdkClient(): void {
  skillsAppSdkClient = null;
}

export type {
  SkillCategoryRecord,
  SkillPackageRecord,
  SkillRecord,
} from "@sdkwork/skills-app-sdk";
