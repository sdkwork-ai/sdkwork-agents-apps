//! Workbench tab navigation port.
//!
//! The standalone Agents client has no URL router: its sidebar tabs are plain
//! component state. Hosts that DO have a router (the Cloud Router portal mounts
//! the workbench under `/playground/*`) need every sidebar tab — 对话 / 生成 /
//! 灵感 / 资产 / 画布 / Agent — to own a real, deep-linkable URL path instead of
//! degrading into a single `/playground` history entry.
//!
//! A sidebar tab can also address a *sub-surface*: 生成 answers on `/playground/generate`
//! as well as on `/playground/image`, `/playground/video` and `/playground/music`,
//! which pre-select that creation mode. The port therefore resolves a
//! {@link WorkbenchLocation} — the tab plus an optional creation mode — rather
//! than a bare tab.
//!
//! The port is deliberately tiny so both shapes stay correct:
//!
//! * `navigateToTab` — the host maps a tab to its route and pushes it.
//! * `resolveLocation` — the host tells the workbench which tab (and creation
//!   mode) the current URL addresses, used on mount, deep links, and
//!   Back/Forward.
//!
//! Leaving the port unconfigured preserves the historical in-memory behaviour.

import {
  DEFAULT_WORKBENCH_TAB,
  isWorkbenchTab,
  type WorkbenchTab,
} from '../components/workbenchTabs';

/**
 * A location the workbench renders.
 *
 * `creationMode` is only meaningful for the 生成 (`creative`) tab and names a
 * member of the shared creation-type taxonomy (`image`, `video`, `music`, …).
 */
export interface WorkbenchLocation {
  tab: WorkbenchTab;
  creationMode?: string;
}

/** Resolves the location the host's current URL addresses. */
export type WorkbenchLocationResolver = () => unknown;

/** @deprecated Tab-only resolver; a host should implement {@link WorkbenchLocationResolver}. */
export type WorkbenchTabLocationResolver = () => unknown;

export interface AgentsWorkbenchNavigationPort {
  /**
   * Resolves the workbench location addressed by the host's current URL.
   *
   * Returning `undefined` (or anything that is not a workbench tab) means the
   * URL carries no tab identity and the workbench keeps its current selection.
   */
  resolveLocation?: WorkbenchLocationResolver;
  /**
   * @deprecated Use {@link resolveLocation}; kept so an existing host that only
   * implemented the tab resolver keeps working.
   */
  resolveTabFromLocation?: WorkbenchTabLocationResolver;
  /** Activates a sidebar tab, giving the host a chance to own the URL. */
  navigateToTab?: (tab: WorkbenchTab) => void;
}

let navigationPort: AgentsWorkbenchNavigationPort | null = null;

/**
 * Binds the host navigation port. Passing `null` restores the in-memory
 * behaviour, which is what an embedding host must do when it unmounts.
 */
export function configureAgentsWorkbenchNavigation(
  port: AgentsWorkbenchNavigationPort | null,
): void {
  navigationPort = port;
}

/** The currently bound port, or `null` when the workbench owns its own state. */
export function getAgentsWorkbenchNavigation(): AgentsWorkbenchNavigationPort | null {
  return navigationPort;
}

/**
 * Resolves the workbench location for the host's current URL.
 *
 * Without a configured resolver, or when the resolver returns something that
 * is not a workbench tab, the default tab is returned so callers can use this
 * as an unconditional initial value. A `creationMode` is only kept for the 生成
 * tab, where a sub-surface can pin the composer mode.
 */
export function resolveWorkbenchLocationFromUrl(): WorkbenchLocation {
  const port = navigationPort;
  const resolved = port?.resolveLocation
    ? port.resolveLocation()
    : port?.resolveTabFromLocation?.();

  if (isWorkbenchTab(resolved)) {
    return { tab: resolved };
  }
  if (isWorkbenchLocation(resolved)) {
    const creationMode =
      resolved.tab === 'creative' && typeof resolved.creationMode === 'string' && resolved.creationMode
        ? resolved.creationMode
        : undefined;
    return creationMode ? { tab: resolved.tab, creationMode } : { tab: resolved.tab };
  }
  return { tab: DEFAULT_WORKBENCH_TAB };
}

/** The workbench tab addressed by the host's current URL. */
export function resolveWorkbenchTabFromLocation(): WorkbenchTab {
  return resolveWorkbenchLocationFromUrl().tab;
}

/**
 * Activates `tab` while respecting the host router.
 *
 * When the host owns navigation it is called and the workbench state stays
 * untouched: the host's route drives the selection (so Back/Forward work). A
 * host that maps tabs to URLs is expected to re-render this workbench with the
 * newly resolved location. Without a port the caller keeps local state, which
 * is the standalone client behaviour.
 *
 * @returns `true` when the host router took ownership of the activation.
 */
export function navigateWorkbenchTab(tab: WorkbenchTab): boolean {
  const navigateToTab = navigationPort?.navigateToTab;
  if (!navigateToTab) {
    return false;
  }
  navigateToTab(tab);
  return true;
}

function isWorkbenchLocation(value: unknown): value is WorkbenchLocation {
  return (
    typeof value === 'object' &&
    value !== null &&
    isWorkbenchTab((value as { tab?: unknown }).tab)
  );
}
