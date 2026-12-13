/**
 * Standalone workbench history port.
 *
 * The PC workbench historically kept its sidebar selection in component state.
 * History mode gives each top-level tab a real URL (`/chat`, `/discover`, ...)
 * and the membership entry its own path (`/membership`) so refresh, deep links,
 * and Back/Forward work without a host router. An embedding host that already
 * configured a navigation port keeps ownership; this module is a no-op in that
 * case.
 */

import {
  DEFAULT_WORKBENCH_TAB,
  type WorkbenchTab,
} from '../components/workbenchTabs';
import {
  configureAgentsWorkbenchNavigation,
  getAgentsWorkbenchNavigation,
  type WorkbenchLocation,
} from '../workbench/navigation';

const TAB_PATHS: Record<WorkbenchTab, string> = {
  chat_session: '/chat',
  agents: '/agents',
  inspiration: '/inspiration',
  creative: '/creative',
  assets: '/assets',
  discover: '/discover',
  canvas: '/canvas',
};

/**
 * Path of the membership (`Go Pro`) surface.
 *
 * The membership page is not a workbench tab: it replaces the rendered tab body
 * with the membership catalog page (`app.agents.membership.catalog`), so it owns
 * a path of its own instead of borrowing a tab's. Keeping it out of
 * {@link TAB_PATHS} is what lets a rail click return to the previously open tab
 * through the browser's Back button.
 */
export const AGENTS_MEMBERSHIP_PATH = '/membership';

const PATH_BY_TAB = new Map<string, WorkbenchTab>(
  Object.entries(TAB_PATHS).map(([tab, path]) => [path, tab as WorkbenchTab]),
);

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname || '/';
}

function resolveTabFromPathname(pathname: string): WorkbenchTab | null {
  const normalized = normalizePathname(pathname);
  const exact = PATH_BY_TAB.get(normalized);
  if (exact) {
    return exact;
  }
  // Discovery capability pages are nested inside the 发现 tab; keep the tab
  // selected instead of redirecting a deep link to the chat surface.
  return normalized.startsWith('/discover/') ? 'discover' : null;
}

function resolveWorkbenchLocation(): WorkbenchLocation {
  return {
    tab: resolveTabFromPathname(window.location.pathname) ?? DEFAULT_WORKBENCH_TAB,
  };
}

function isMembershipPathname(pathname: string): boolean {
  return normalizePathname(pathname) === AGENTS_MEMBERSHIP_PATH;
}

/**
 * Pushes the membership path as a real history entry.
 *
 * `pushState` does not fire `popstate`, so the workbench is notified explicitly
 * — the same contract {@link navigateToTab} honours.
 */
function openMembershipSurface(): void {
  if (isMembershipPathname(window.location.pathname)) {
    return;
  }
  window.history.pushState({ surface: 'membership' }, '', AGENTS_MEMBERSHIP_PATH);
  window.dispatchEvent(new PopStateEvent('popstate', { state: { surface: 'membership' } }));
}

/**
 * Installs the standalone history port before the first render.
 *
 * A URL that carries no known tab is normalized to the default tab with
 * `replaceState`, so the first history entry is always canonical.
 */
export function initializeAgentsWorkbenchHistory(): void {
  if (typeof window === 'undefined' || getAgentsWorkbenchNavigation()) {
    return;
  }

  // The membership path addresses no tab, so it has to be recognized before the
  // unknown-path normalization would rewrite a deep link to the default tab.
  if (
    !isMembershipPathname(window.location.pathname)
    && !resolveTabFromPathname(window.location.pathname)
  ) {
    window.history.replaceState(
      null,
      '',
      `${TAB_PATHS[DEFAULT_WORKBENCH_TAB]}${window.location.search}`,
    );
  }

  configureAgentsWorkbenchNavigation({
    resolveLocation: resolveWorkbenchLocation,
    resolveMembershipFromLocation: () => isMembershipPathname(window.location.pathname),
    navigateToMembership: openMembershipSurface,
    navigateToTab: (tab) => {
      const path = TAB_PATHS[tab];
      if (normalizePathname(window.location.pathname) === path) {
        return;
      }
      window.history.pushState({ tab }, '', path);
      // pushState does not fire popstate; notify the workbench so the host
      // router contract (resolve the new location) is honoured.
      window.dispatchEvent(new PopStateEvent('popstate', { state: { tab } }));
    },
  });
}
