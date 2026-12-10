import type { WorkbenchTab } from '../components/workbenchTabs';

/**
 * A location the workbench renders: a sidebar tab, optionally pinned to a
 * creation sub-surface (`image`, `video`, `music`, …).
 */
export interface AgentsWorkbenchNavigationLocation {
  tab: WorkbenchTab;
  /** Creation modality forwarded to the 生成 composer. */
  creationMode?: string;
}

/**
 * Host-owned navigation port.
 *
 * A host that owns a router (for example a portal that mounts the workbench at
 * `/playground/*`) binds this port so sidebar tabs become URLs and a URL
 * becomes the active tab. The workbench keeps its own state when no port is
 * bound, so standalone clients are unaffected.
 */
export interface AgentsWorkbenchNavigationPort {
  /** Resolves the tab addressed by the host's current location. */
  resolveLocation: () => AgentsWorkbenchNavigationLocation | undefined;
  /** Pushes the host location for a tab chosen in the workbench. */
  navigateToTab: (tab: WorkbenchTab) => void;
}

let activePort: AgentsWorkbenchNavigationPort | null = null;
const listeners = new Set<() => void>();

/**
 * Binds (or clears) the host navigation port.
 *
 * The host re-binds on every location change; subscribers adopt the resolved
 * location after each bind. Passing `null` on unmount only detaches the port —
 * the workbench keeps rendering the tab it already had.
 */
export function configureAgentsWorkbenchNavigation(
  port: AgentsWorkbenchNavigationPort | null,
): void {
  activePort = port;
  for (const listener of listeners) {
    listener();
  }
}

/** Returns the currently bound port, if any. */
export function readAgentsWorkbenchNavigation(): AgentsWorkbenchNavigationPort | null {
  return activePort;
}

/**
 * Subscribes to port (re)binding. Returns the removal callback the workbench
 * MUST call on unmount.
 */
export function subscribeAgentsWorkbenchNavigation(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
