import type {
  SdkworkCouponRechargeService,
  SdkworkMembershipCheckoutService,
  SdkworkPointsRechargeService,
} from '@sdkwork/order-service';
import type { SdkworkTeamSubscriptionPort } from '@sdkwork/membership-pc-subscription/catalog';

export interface AgentsTokenPlanRuntime {
  checkoutService?: SdkworkMembershipCheckoutService;
  couponRechargeService?: SdkworkCouponRechargeService;
  onLoginRequired?: () => void;
  pointsRechargeService?: SdkworkPointsRechargeService;
  prepare?: () => Promise<void> | void;
  /**
   * Host implementation of the shared organization (team) subscription port.
   *
   * Supplying it lets the membership page offer the 团队订阅 audience next to
   * 个人订阅: the shared catalog owns the seat surface, while the port supplies
   * the membership/IAM/order facts it cannot read itself. A host that omits it
   * keeps the personal-only catalog.
   */
  teamSubscription?: SdkworkTeamSubscriptionPort;
}

const TOKEN_PLAN_RUNTIME_KEY = Symbol.for('sdkwork.agents.tokenPlanRuntime');

type GlobalTokenPlanRuntime = typeof globalThis & {
  [TOKEN_PLAN_RUNTIME_KEY]?: AgentsTokenPlanRuntime;
};

const runtimeListeners = new Set<() => void>();

export function configureAgentsTokenPlanRuntime(runtime: AgentsTokenPlanRuntime | null): void {
  const globalRegistry = globalThis as GlobalTokenPlanRuntime;
  if (runtime) {
    globalRegistry[TOKEN_PLAN_RUNTIME_KEY] = runtime;
  } else {
    delete globalRegistry[TOKEN_PLAN_RUNTIME_KEY];
  }
  // The catalog page may have mounted before the embedding host or the
  // standalone bootstrap landed its runtime; notify it so the page can render
  // against the services that actually exist instead of an empty runtime.
  for (const listener of runtimeListeners) {
    listener();
  }
}

export function getAgentsTokenPlanRuntime(): AgentsTokenPlanRuntime {
  return (globalThis as GlobalTokenPlanRuntime)[TOKEN_PLAN_RUNTIME_KEY] ?? {};
}

export function hasAgentsTokenPlanRuntime(): boolean {
  return Boolean((globalThis as GlobalTokenPlanRuntime)[TOKEN_PLAN_RUNTIME_KEY]);
}

/**
 * Subscribes to token-plan runtime configuration changes.
 *
 * The membership page mounts as soon as its path is active, while the runtime
 * (checkout, recharge, coupon services, login redirect) is prepared
 * asynchronously. A subscriber re-reads `getAgentsTokenPlanRuntime()` when the
 * host configures it, so the catalog never mounts against half a runtime.
 *
 * @returns the unsubscribe callback.
 */
export function subscribeAgentsTokenPlanRuntime(listener: () => void): () => void {
  runtimeListeners.add(listener);
  return () => {
    runtimeListeners.delete(listener);
  };
}
