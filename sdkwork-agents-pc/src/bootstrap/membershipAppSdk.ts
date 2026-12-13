/**
 * Generated membership app SDK client owned by the PC bootstrap.
 *
 * The Agents membership page already reaches the membership app API through
 * `@sdkwork/membership-service` for the personal catalog, but that service tree
 * publishes only the commerce reads/writes declared in
 * `APP_MEMBERSHIP_METHOD_TREE`. The organization (team) subscription endpoints
 * (`/memberships/team/...`) exist only on the generated app SDK, so the team
 * port is built on this client instead of widening the shared service tree for
 * one host.
 *
 * Construction rules follow the other PC app SDK clients
 * (`APP_PC_ARCHITECTURE_SPEC.md` section 1): the client is created here in the
 * bootstrap layer, authenticated by the single global TokenManager, and handed
 * to the domain adapter; no feature package ever builds a client or an auth
 * header.
 */

import {
  createClient,
  type SdkworkAppClient as GeneratedMembershipAppClient,
  type SdkworkAppConfig,
} from '@sdkwork/membership-app-sdk';
import {
  getSdkworkChatGlobalTokenManager,
} from '@sdkwork/agents-pc-core/session';
import { normalizeAppbaseGatewayBaseUrl, resolveAgentsPcRuntimeConfig } from './runtimeConfig';

const APP_API_SUFFIX = '/app/v3/api';

let membershipAppSdkClient: GeneratedMembershipAppClient | null = null;

/**
 * Origin the generated membership app SDK talks to.
 *
 * Every SDKWork app API is served by the same platform gateway, and the client
 * appends `/app/v3/api` itself, so the configured Appbase gateway origin is the
 * canonical base. A value that already carries the App API suffix is reduced to
 * its origin to avoid a double prefix.
 */
export function resolveMembershipAppApiOrigin(): string {
  const configured = normalizeAppbaseGatewayBaseUrl(
    resolveAgentsPcRuntimeConfig().appbaseAppApiBaseUrl,
  );
  return configured.endsWith(APP_API_SUFFIX)
    ? configured.slice(0, -APP_API_SUFFIX.length)
    : configured;
}

/**
 * Configuration for the generated membership app client.
 *
 * Only the global TokenManager is supplied: it is read on every request, so an
 * organization-scoped session switch (or a token refresh) reaches this client
 * without rebuilding it. Explicit tokens are deliberately not passed, because a
 * snapshot taken at construction would outrank the manager.
 */
export function createMembershipAppSdkClientConfig(): SdkworkAppConfig {
  return {
    baseUrl: resolveMembershipAppApiOrigin(),
    platform: 'pc',
    tokenManager: getSdkworkChatGlobalTokenManager(),
  };
}

export function initMembershipAppSdkClient(
  config: SdkworkAppConfig = createMembershipAppSdkClientConfig(),
): GeneratedMembershipAppClient {
  membershipAppSdkClient = createClient(config);
  return membershipAppSdkClient;
}

export function getMembershipAppSdkClient(): GeneratedMembershipAppClient {
  return membershipAppSdkClient ?? initMembershipAppSdkClient();
}

export function resetMembershipAppSdkClient(): void {
  membershipAppSdkClient = null;
}
