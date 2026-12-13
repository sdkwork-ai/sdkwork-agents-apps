import { useEffect, useState } from 'react';
import { LoadingBlock, StatusNotice } from '@sdkwork/ui-pc-react';
import { AgentsTokenPlanSurface } from './AgentsTokenPlanSurface';
import { translateMembershipText as t } from './i18n';
import {
  getAgentsTokenPlanRuntime,
  hasAgentsTokenPlanRuntime,
  subscribeAgentsTokenPlanRuntime,
} from './runtime';

/**
 * The canonical Agents token-plan page.
 *
 * Mirrors the Cloud Router `CloudRouterTokenPlanPage`: a centered page title over
 * the shared token-plan surface, with the same container width, padding, and
 * responsive rhythm. The visual fill comes from the Agents `--ag-color-*` ladder
 * instead of a literal portal palette so the page inherits the workbench canvas
 * in both color modes, while the catalog itself stays the shared component.
 *
 * The page is a real route destination (`/membership` when the standalone history
 * port owns navigation), so a deep link, a reload, and Back/Forward all land
 * here.
 */
export function AgentsTokenPlanPage() {
  // The runtime is configured asynchronously by the standalone bootstrap (or by
  // an embedding host at module scope), so the page subscribes instead of
  // capturing the first empty runtime it sees.
  const [runtime, setRuntime] = useState(getAgentsTokenPlanRuntime);
  const [isRuntimeConfigured, setIsRuntimeConfigured] = useState(hasAgentsTokenPlanRuntime);
  // A host that configures the runtime before render (the Cloud Router host does
  // it at module scope) is ready immediately; only the asynchronous standalone
  // bootstrap needs the prepare step.
  const [isReady, setIsReady] = useState(() => {
    const initialRuntime = getAgentsTokenPlanRuntime();
    return hasAgentsTokenPlanRuntime() && !initialRuntime.prepare;
  });
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => subscribeAgentsTokenPlanRuntime(() => {
    setRuntime(getAgentsTokenPlanRuntime());
    const configured = hasAgentsTokenPlanRuntime();
    setIsRuntimeConfigured(configured);
    // A host that tears its runtime down must not leave the catalog mounted
    // against services that no longer exist.
    if (!configured) {
      setIsReady(false);
    }
  }), []);

  useEffect(() => {
    if (!isRuntimeConfigured) {
      return undefined;
    }
    if (!runtime.prepare) {
      setIsReady(true);
      return undefined;
    }
    let cancelled = false;
    void Promise.resolve(runtime.prepare())
      .then(() => {
        if (!cancelled) {
          setIsReady(true);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setLoadError(
            reason instanceof Error
              ? reason.message
              : t('agents.membership.page.loadFailedMessage'),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isRuntimeConfigured, runtime]);

  return (
    <div
      className="h-full min-h-0 w-full overflow-y-auto bg-[var(--ag-color-background,#F4F7FC)]"
      data-agents-token-plan-page
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-10 md:px-6 lg:px-8">
        <header className="text-center">
          <h1 className="text-3xl font-bold tracking-tight text-[var(--ag-color-text-primary,#0A1B3D)] sm:text-4xl">
            {t('agents.membership.page.title')}
          </h1>
        </header>
      </div>

      {loadError ? (
        <div className="px-6 pb-12">
          <StatusNotice title={t('agents.membership.page.loadFailedTitle')} tone="danger">
            {loadError}
          </StatusNotice>
        </div>
      ) : isReady ? (
        <AgentsTokenPlanSurface />
      ) : (
        <div className="px-6 pb-12">
          <LoadingBlock label={t('agents.membership.page.loading')} />
        </div>
      )}
    </div>
  );
}
