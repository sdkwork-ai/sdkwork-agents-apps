import { useMemo } from 'react';
import { getAgentsPcI18nLocale } from '@sdkwork/agents-pc-commons';
import { SdkworkSubscriptionIntlProvider } from '@sdkwork/membership-pc-subscription';
import {
  SdkworkSubscriptionCatalogPage,
  sdkworkSubscriptionCatalogHostComponents,
  type SdkworkSubscriptionCatalogAngelProps,
  type SdkworkSubscriptionCatalogBoardProps,
  type SdkworkSubscriptionCatalogTeamProps,
  type SdkworkSubscriptionCatalogTranslate,
} from '@sdkwork/membership-pc-subscription/catalog';
import { hasSdkworkMembershipSession } from '@sdkwork/membership-service';
import {
  AgentsTokenPlanCheckoutModal,
  AgentsTokenPlanPointsDetailsModal,
  AgentsTokenPlanPointsPurchaseModal,
  AgentsTokenPlanRedeemModal,
} from './TokenPlanModals';
import { useAgentsTokenPlanMemberSummary } from './memberSummary';
import { useAgentsTokenPlanNotify } from './notify';
import { getAgentsTokenPlanRuntime } from './runtime';
import { translateMembershipCatalogText } from './i18n';

/**
 * The canonical Agents token-plan surface.
 *
 * This is the Agents counterpart of the Cloud Router `CloudRouterTokenPlanSurface`:
 * the shared `SdkworkSubscriptionCatalogPage` owns the catalog, the plan cards,
 * the tier comparison, the billing-cycle switch, and the audience switch, while
 * this composition supplies the host modals, the notification outlet, the
 * member summary, and the checkout port.
 *
 * The audience switch is the same one the portal renders: 个人订阅 / 团队订阅 /
 * 天使会员 / 私董会会员. Team is offered only when the host injected a team
 * subscription port (the shared surface has no transport of its own); the angel
 * and private-board tabs appear when the tenant enabled those programs, which
 * the shared page reads through the membership service.
 *
 * Every Agents entry point (the `/membership` page and the purchase overlay the
 * chat surface opens) renders this surface so catalog behavior, modals,
 * notifications, and visual treatment cannot drift.
 */
export function AgentsTokenPlanSurface() {
  const locale = getAgentsPcI18nLocale();
  const { memberSummary, refreshMembership, setMembershipTierKey } = useAgentsTokenPlanMemberSummary();
  const { NotifyOutlet, onNotify } = useAgentsTokenPlanNotify();
  const runtime = getAgentsTokenPlanRuntime();

  // The shared package owns the surfaces and asks the host for copy through one
  // lookup, so the host keeps a single translation entry point per audience.
  const translate = useMemo<SdkworkSubscriptionCatalogTranslate>(
    () => (key, defaultValue) => translateMembershipCatalogText(key, defaultValue),
    [],
  );

  const angel = useMemo<SdkworkSubscriptionCatalogAngelProps>(() => ({ translate }), [translate]);
  const board = useMemo<SdkworkSubscriptionCatalogBoardProps>(() => ({ translate }), [translate]);

  const teamPort = runtime.teamSubscription;
  const team = useMemo<SdkworkSubscriptionCatalogTeamProps | undefined>(
    () => (teamPort
      ? {
        port: teamPort,
        signedIn: hasSdkworkMembershipSession(),
        translate,
        ...(locale ? { locale } : {}),
      }
      : undefined),
    [locale, teamPort, translate],
  );

  return (
    <SdkworkSubscriptionIntlProvider locale={locale}>
      <div className="mx-auto w-full max-w-7xl px-4 py-10 md:px-6 lg:px-8" data-agents-token-plan-surface>
        <SdkworkSubscriptionCatalogPage
          angel={angel}
          board={board}
          checkoutPort={runtime.checkoutService}
          components={{
            ...sdkworkSubscriptionCatalogHostComponents,
            checkoutModal: AgentsTokenPlanCheckoutModal,
            pointsDetailsModal: AgentsTokenPlanPointsDetailsModal,
            pointsPurchaseModal: AgentsTokenPlanPointsPurchaseModal,
            redeemModal: AgentsTokenPlanRedeemModal,
          }}
          memberSummary={memberSummary}
          notifyOutlet={NotifyOutlet}
          onLoginRequired={runtime.onLoginRequired}
          onMembershipTierUpdated={(membershipTierKey) => {
            setMembershipTierKey(membershipTierKey);
            void refreshMembership().catch(() => undefined);
          }}
          onNotify={onNotify}
          team={team}
        />
      </div>
    </SdkworkSubscriptionIntlProvider>
  );
}
