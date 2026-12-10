/**
 * Bottom tab descriptors for the Agents mini program shell.
 *
 * The tab set and the route id behind each tab are identical to the H5 and
 * Flutter mobile roots; only the physical page path differs
 * (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` sections 4 and 7,
 * `specs/client-page-parity.spec.json` `navigation.mobileBottomTabs`).
 *
 * The 发现 hub owns the discovery entries (knowledge bases, experts, skills,
 * connectors, inspiration) and 我的 owns the content library plus every
 * secondary surface (assets, membership, projects, library, automation,
 * history, settings), so neither consumes a second tab slot.
 */

import {
  AGENTS_MP_CATALOG_LIST_ROUTE_ID,
  AGENTS_MP_CONVERSATION_CHAT_ROUTE_ID,
  AGENTS_MP_CONVERSATION_PAGE,
  AGENTS_MP_CREATIVE_PAGE,
  AGENTS_MP_CREATIVE_STUDIO_ROUTE_ID,
  AGENTS_MP_DISCOVER_INDEX_ROUTE_ID,
  AGENTS_MP_DISCOVER_PAGE,
  AGENTS_MP_EXPERTS_PAGE,
  AGENTS_MP_PROFILE_INDEX_ROUTE_ID,
  AGENTS_MP_PROFILE_PAGE,
} from "./routeRegistry";

/** Stable tab identifiers shared by every mobile root. */
export type AgentsMpTabId = "chat" | "agents" | "creative" | "discover" | "profile";

export interface AgentsMpTabDescriptor {
  readonly tab: AgentsMpTabId;
  /** Route identity behind this tab (section 7). */
  readonly routeId: string;
  /** Mini program page that renders the tab (no leading slash in `app.json`). */
  readonly pagePath: string;
  /** `wx.switchTab` target (tab bar pages are addressed with a leading slash). */
  readonly url: string;
  /** i18n key for the tab label. */
  readonly labelKey: string;
  /** Glyph name resolved by the shell renderer. */
  readonly glyph: string;
}

function toTab(
  tab: AgentsMpTabId,
  routeId: string,
  pagePath: string,
  labelKey: string,
  glyph: string,
): AgentsMpTabDescriptor {
  return { tab, routeId, pagePath, url: `/${pagePath}`, labelKey, glyph };
}

/** The five mobile destinations, in the contract's order: 对话, Agent, 生成, 发现, 我的. */
export const AGENTS_MP_TABS: readonly AgentsMpTabDescriptor[] = [
  toTab(
    "chat",
    AGENTS_MP_CONVERSATION_CHAT_ROUTE_ID,
    AGENTS_MP_CONVERSATION_PAGE,
    "agents.mobile.tab.tasks",
    "message-square",
  ),
  toTab(
    "agents",
    AGENTS_MP_CATALOG_LIST_ROUTE_ID,
    AGENTS_MP_EXPERTS_PAGE,
    "agents.mobile.tab.experts",
    "infinity",
  ),
  toTab(
    "creative",
    AGENTS_MP_CREATIVE_STUDIO_ROUTE_ID,
    AGENTS_MP_CREATIVE_PAGE,
    "agents.mobile.tab.creative",
    "palette",
  ),
  toTab(
    "discover",
    AGENTS_MP_DISCOVER_INDEX_ROUTE_ID,
    AGENTS_MP_DISCOVER_PAGE,
    "agents.mobile.tab.discover",
    "compass",
  ),
  toTab(
    "profile",
    AGENTS_MP_PROFILE_INDEX_ROUTE_ID,
    AGENTS_MP_PROFILE_PAGE,
    "agents.mobile.tab.profile",
    "user-round",
  ),
];

/** Resolves the tab that owns a route id, or `undefined` for nested surfaces. */
export function resolveAgentsMpTabByRouteId(routeId: string): AgentsMpTabDescriptor | undefined {
  return AGENTS_MP_TABS.find((entry) => entry.routeId === routeId);
}

/**
 * Platform glyph for a tab icon.
 *
 * Mini program WXML cannot inline the SVG icon components the PC and H5 roots
 * use, and this root ships no binary icon assets, so the shell renders a
 * monochrome text symbol instead. Text presentation inherits `color`, which is
 * what keeps the active/inactive affordance working; the glyph *name* stays the
 * shared vocabulary (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 7).
 */
const TAB_GLYPH_SYMBOLS: Record<string, string> = {
  "message-square": "▣",
  sparkles: "✦",
  palette: "◒",
  image: "▨",
  infinity: "∞",
  compass: "◎",
  "user-round": "◍",
  "book-open": "▤",
  timer: "◷",
  "share-2": "◈",
};

export function resolveAgentsMpTabGlyphSymbol(glyph: string): string {
  return TAB_GLYPH_SYMBOLS[glyph] ?? "•";
}

/** Tab label/icon state for one page, so every page renders the same tab bar. */
export interface AgentsMpTabBarItem {
  readonly tab: AgentsMpTabId;
  readonly url: string;
  readonly label: string;
  readonly glyph: string;
  readonly symbol: string;
  readonly active: boolean;
}

export function resolveAgentsMpTabBarItems(
  activeTab: AgentsMpTabId,
  translate: (key: string) => string,
): AgentsMpTabBarItem[] {
  return AGENTS_MP_TABS.map((entry) => ({
    tab: entry.tab,
    url: entry.url,
    label: translate(entry.labelKey),
    glyph: entry.glyph,
    symbol: resolveAgentsMpTabGlyphSymbol(entry.glyph),
    active: entry.tab === activeTab,
  }));
}
