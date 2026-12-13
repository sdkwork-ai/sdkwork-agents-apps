import { getSdkworkChatGlobalTokenManager } from '@sdkwork/agents-pc-core/session';
import { configureAgentsTokenPlanRuntime } from '@sdkwork/agents-pc-membership/runtime';
import {
  bootstrapSdkworkMembershipAppService,
  configureSdkworkMembershipSessionTokenProvider,
} from '@sdkwork/membership-service';
import {
  bootstrapSdkworkOrderAppService,
  configureSdkworkOrderSessionTokenProvider,
  createSdkworkCouponRechargeService,
  createSdkworkMembershipCheckoutService,
  createSdkworkPointsRechargeService,
} from '@sdkwork/order-service';
import { buildLoginRedirect } from '../authRouting';
import { createAgentsTeamSubscriptionPort } from './agentsTeamSubscriptionPort';
import { getAgentsPcAppbaseAppClient, hydrateAgentsPcIamSession } from './iamRuntime';
import { getMembershipAppSdkClient, resetMembershipAppSdkClient } from './membershipAppSdk';
import { resolveAgentsPcRuntimeConfig } from './runtimeConfig';

let prepared = false;

export function prepareStandaloneAgentsTokenPlanRuntime(): void {
  if (prepared) return;
  const config = resolveAgentsPcRuntimeConfig();
  const environment = import.meta.env as Record<string, unknown>;
  const membershipBaseUrl = readString(environment.VITE_SDKWORK_MEMBERSHIP_APP_API_BASE_URL)
    ?? config.appbaseAppApiBaseUrl;
  const orderBaseUrl = readString(environment.VITE_SDKWORK_ORDER_APP_API_BASE_URL)
    ?? config.appbaseAppApiBaseUrl;
  const tokenManager = getSdkworkChatGlobalTokenManager();

  bootstrapSdkworkMembershipAppService({ baseUrl: membershipBaseUrl, tokenManager });
  const orderService = bootstrapSdkworkOrderAppService({ baseUrl: orderBaseUrl, tokenManager });
  const checkoutService = createSdkworkMembershipCheckoutService({ appService: orderService });
  const readTokens = () => tokenManager.getTokens();
  configureSdkworkMembershipSessionTokenProvider(readTokens);
  configureSdkworkOrderSessionTokenProvider(readTokens);
  configureAgentsTokenPlanRuntime({
    checkoutService,
    couponRechargeService: createSdkworkCouponRechargeService({ appService: orderService }),
    onLoginRequired: () => {
      const { hash, pathname, search } = window.location;
      window.location.assign(buildLoginRedirect(pathname, search, hash));
    },
    pointsRechargeService: createSdkworkPointsRechargeService({ appService: orderService }),
    // The team surface needs facts from three owners: membership (the generated
    // app client), IAM (the appbase client the IAM runtime already composes),
    // and order (the checkout just created). The port lives in this composition
    // layer so the membership feature package stays presentational.
    teamSubscription: createAgentsTeamSubscriptionPort({
      checkoutService,
      getAppbaseClient: getAgentsPcAppbaseAppClient,
      getMembershipClient: getMembershipAppSdkClient,
      switchOrganization: async (organizationId) => {
        await getAgentsPcAppbaseAppClient().auth.sessions.organizationSelection.create({
          organizationId,
        });
        await hydrateAgentsPcIamSession();
        // The new session carries the organization claim; rebuild the membership
        // client so a later read cannot reuse a client bound to the old scope.
        resetMembershipAppSdkClient();
      },
    }),
  });
  prepared = true;
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}
