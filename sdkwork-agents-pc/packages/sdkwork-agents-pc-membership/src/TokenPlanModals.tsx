import { Gem } from 'lucide-react';
import {
  Button,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from '@sdkwork/ui-pc-react';
import { SdkworkOrderCheckoutDialog } from '@sdkwork/order-pc-checkout';
import {
  SdkworkCouponRedemptionDialog,
  SdkworkPointsRechargeDialog,
} from '@sdkwork/order-pc-recharge';
import type {
  SdkworkSubscriptionCatalogCheckoutModalProps,
  SdkworkSubscriptionCatalogModalProps,
} from '@sdkwork/membership-pc-subscription/catalog';
import { getAgentsTokenPlanRuntime } from './runtime';
import { translateMembershipText as t } from './i18n';

/**
 * Host modals handed to the shared subscription catalog page.
 *
 * Every dialog is a shared SDKWork component (`@sdkwork/order-pc-checkout`,
 * `@sdkwork/order-pc-recharge`, and the `@sdkwork/ui-pc-react` modal
 * primitives) — the same components the Cloud Router token-plan surface mounts —
 * so the Agents catalog cannot grow a second, visually different purchase flow.
 * Copy stays product-owned and is translated through this package's local
 * `agents.membership.*` catalog.
 */

export function AgentsTokenPlanCheckoutModal({
  isOpen,
  onClose,
  onPaymentCompleted,
  onPaymentStatus,
  onPurchase,
  plan,
}: SdkworkSubscriptionCatalogCheckoutModalProps) {
  return (
    <SdkworkOrderCheckoutDialog
      copy={{
        activationDescription: t('agents.membership.checkout.activationDescription'),
        activationTitle: t('agents.membership.checkout.activationTitle'),
        close: t('agents.membership.close'),
        completed: t('agents.membership.checkout.completed'),
        creatingPayment: t('agents.membership.checkout.creatingPayment'),
        paymentUnavailable: t('agents.membership.checkout.paymentUnavailable'),
        paymentUnavailableDescription: t(
          'agents.membership.checkout.paymentUnavailableDescription',
        ),
        payByQr: t('agents.membership.checkout.payByQr'),
        price: t('agents.membership.checkout.price'),
        retry: t('agents.membership.checkout.retry'),
        scanPrompt: t('agents.membership.checkout.scanPrompt'),
        secureDescription: t('agents.membership.checkout.secureDescription'),
        secureTitle: t('agents.membership.checkout.secureTitle'),
        selectedItem: t('agents.membership.checkout.selectedItem'),
        title: t('agents.membership.checkout.title'),
      }}
      driver={{
        createPayment: onPurchase,
        getPaymentStatus: onPaymentStatus
          ? (payment) => payment.orderId
            ? onPaymentStatus(payment.orderId)
            : Promise.resolve({ ...payment, status: 'failed' })
          : undefined,
        onPaymentCompleted,
      }}
      isOpen={isOpen}
      onClose={onClose}
      summary={plan ? {
        id: plan.id,
        name: plan.name,
        originalPriceLabel: plan.originalPrice,
        periodLabel: plan.packagePeriodLabel,
        priceLabel: plan.priceLabel,
      } : null}
    />
  );
}

export function AgentsTokenPlanPointsPurchaseModal({
  currentPoints,
  isOpen,
  onClose,
}: SdkworkSubscriptionCatalogModalProps) {
  return (
    <SdkworkPointsRechargeDialog
      copy={{
        account: t('agents.membership.points.account'),
        agreement: t('agents.membership.points.agreement'),
        agreementAccepted: t('agents.membership.points.agreementAccepted'),
        agreementRequired: t('agents.membership.points.agreementRequired'),
        close: t('agents.membership.close'),
        completed: t('agents.membership.points.completed'),
        confirmPayment: t('agents.membership.points.confirmPayment'),
        creatingPayment: t('agents.membership.points.creatingPayment'),
        emptyPackages: t('agents.membership.points.emptyPackages'),
        loadFailed: t('agents.membership.points.loadFailed'),
        loadingPackages: t('agents.membership.points.loadingPackages'),
        myPoints: t('agents.membership.points.myPoints'),
        notice: t('agents.membership.points.notice'),
        paymentUnavailable: t('agents.membership.points.paymentUnavailable'),
        paymentUnavailableDescription: t(
          'agents.membership.points.paymentUnavailableDescription',
        ),
        pointsUnit: t('agents.membership.points.unit'),
        retry: t('agents.membership.points.retry'),
        scanPrompt: t('agents.membership.points.scanPrompt'),
        title: t('agents.membership.points.purchaseTitle'),
      }}
      currentPoints={currentPoints}
      isOpen={isOpen}
      onClose={onClose}
      service={getAgentsTokenPlanRuntime().pointsRechargeService}
    />
  );
}

export function AgentsTokenPlanPointsDetailsModal({
  currentPoints,
  isOpen,
  onClose,
}: SdkworkSubscriptionCatalogModalProps) {
  return (
    <Modal onOpenChange={(open) => { if (!open) onClose(); }} open={isOpen}>
      <ModalContent size="sm">
        <ModalHeader>
          <div className="flex items-center gap-3">
            <Gem aria-hidden="true" className="h-5 w-5 text-[var(--ag-color-primary,#165DFF)]" />
            <ModalTitle>{t('agents.membership.points.title')}</ModalTitle>
          </div>
        </ModalHeader>
        <ModalBody className="space-y-4">
          <div className="flex items-center justify-between rounded-[var(--ag-radius-md)] bg-[var(--ag-color-surface-muted,#EAF1FB)] px-4 py-4">
            <span className="text-sm text-[var(--ag-color-text-secondary,#5B6B88)]">
              {t('agents.membership.points.currentBalance')}
            </span>
            <span className="text-2xl font-semibold text-[var(--ag-color-primary,#165DFF)]">{currentPoints ?? 0}</span>
          </div>
          <p className="text-sm leading-6 text-[var(--ag-color-text-secondary,#5B6B88)]">
            {t('agents.membership.points.description')}
          </p>
        </ModalBody>
        <ModalFooter>
          <Button onClick={onClose} type="button">{t('agents.membership.close')}</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

export function AgentsTokenPlanRedeemModal({ isOpen, onClose }: SdkworkSubscriptionCatalogModalProps) {
  return (
    <SdkworkCouponRedemptionDialog
      copy={{
        cashCredited: t('agents.membership.redeem.cashCredited'),
        close: t('agents.membership.close'),
        codeLabel: t('agents.membership.redeem.codeLabel'),
        codePlaceholder: t('agents.membership.redeem.codePlaceholder'),
        dailyQuota: t('agents.membership.redeem.dailyQuota'),
        description: t('agents.membership.redeem.description'),
        expiresAt: t('agents.membership.redeem.expiresAt'),
        invalidCode: t('agents.membership.redeem.invalidCode'),
        pointsCredited: t('agents.membership.redeem.pointsCredited'),
        redeem: t('agents.membership.redeem.submit'),
        redeeming: t('agents.membership.redeem.submitting'),
        subscriptionActivated: t('agents.membership.redeem.subscriptionActivated'),
        title: t('agents.membership.redeem.title'),
        tokenBankCredited: t('agents.membership.redeem.tokenBankCredited'),
        totalQuota: t('agents.membership.redeem.totalQuota'),
      }}
      isOpen={isOpen}
      onClose={onClose}
      service={getAgentsTokenPlanRuntime().couponRechargeService}
    />
  );
}
