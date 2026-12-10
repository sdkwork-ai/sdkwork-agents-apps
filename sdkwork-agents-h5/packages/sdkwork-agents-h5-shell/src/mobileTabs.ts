/**
 * Bottom tab descriptors for the Agents mobile shells (H5, mini program,
 * Flutter). The tab set and the route id behind each tab are identical across
 * the mobile roots; only the rendered screen and the physical container differ.
 *
 * Authority: `APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 4 (shell owns
 * tab/stack ownership), section 7 (route identity alignment), and section 7.1
 * (the bottom bar renders at most five destinations). The five tabs are exactly
 * the declared `navigation.mobileBottomTabs` set with
 * `navigation.mobileAccountPlacement: "tab"`: the account destination occupies
 * the fifth slot.
 *
 * Discover hub surface (the WeChat-style secondary navigation hub) owns the
 * discovery-type entries: inspiration is reached from 发现, not from the bar.
 * Assets are content-library surfaces reached from 我的. Everything else PC keeps
 * stays reachable from the profile hub.
 */

import {
  AGENT_CATALOG_LIST_ROUTE_ID,
  CONVERSATION_CHAT_ROUTE_ID,
  CREATIVE_STUDIO_ROUTE_ID,
  DISCOVER_INDEX_ROUTE_ID,
  PROFILE_INDEX_ROUTE_ID,
} from "./routeRegistry";

/** Stable tab identifiers shared by every mobile root. */
export type AgentsMobileTabId =
  | "chat"
  | "agents"
  | "creative"
  | "discover"
  | "profile";

export interface AgentsMobileTabDescriptor {
  readonly tab: AgentsMobileTabId;
  /** Route identity behind this tab (section 7). */
  readonly routeId: string;
  /** i18n key for the tab label. */
  readonly labelKey: string;
  /** Ordered leading glyph name resolved by the shell renderer. */
  readonly glyph: string;
}

export const AGENTS_MOBILE_TABS: readonly AgentsMobileTabDescriptor[] = [
  {
    tab: "chat",
    routeId: CONVERSATION_CHAT_ROUTE_ID,
    labelKey: "agents.mobile.tab.chat",
    glyph: "message-square",
  },
  {
    tab: "agents",
    routeId: AGENT_CATALOG_LIST_ROUTE_ID,
    labelKey: "agents.mobile.tab.agents",
    glyph: "infinity",
  },
  {
    tab: "creative",
    routeId: CREATIVE_STUDIO_ROUTE_ID,
    labelKey: "agents.mobile.tab.creative",
    glyph: "wand-2",
  },
  {
    tab: "discover",
    routeId: DISCOVER_INDEX_ROUTE_ID,
    labelKey: "agents.mobile.tab.discover",
    glyph: "sparkles",
  },
  {
    tab: "profile",
    routeId: PROFILE_INDEX_ROUTE_ID,
    labelKey: "agents.mobile.tab.profile",
    glyph: "user-round",
  },
];

/** Resolves the tab that owns a route id, or `undefined` for nested surfaces. */
export function resolveAgentsMobileTabByRouteId(
  routeId: string,
): AgentsMobileTabDescriptor | undefined {
  return AGENTS_MOBILE_TABS.find((entry) => entry.routeId === routeId);
}
