/**
 * Public data contract of `@sdkwork/agents-pc-agent-selector`.
 *
 * The package does not know any host SDK. A host (for example sdkwork-iam)
 * adapts its own agent catalog into an {@link AgentSelectorDirectory} and
 * injects it, so authentication, tenant scope, transport and pagination stay
 * owned by the host.
 */

/** One selectable agent rendered by the selector. */
export interface AgentSelectorAgent {
  /** Stable unique id; used as the list key, the de-duplication key and the selection identity. */
  id: string;
  /** Business agent id when it differs from `id` (for example a release id vs an agent id). */
  agentId?: string;
  /** Human readable code, for example `writer-pro`. */
  code?: string;
  /** Display name; the only required presentation field besides `id`. */
  displayName: string;
  /** Short summary shown under the name. */
  description?: string;
  /** Raw catalog status, for example `active`, `draft`, `disabled`. */
  status?: string;
  /** Raw catalog visibility, for example `private`, `team`, `public`. */
  visibility?: string;
  /** Display-only tags. */
  tags?: readonly string[];
  /** Avatar image URL; the selector falls back to the first letter of `displayName`. */
  avatarUrl?: string;
  /** Owner / tenant display label, for example a team name. */
  ownerLabel?: string;
}

/** Paging and filter input accepted by a directory. */
export interface AgentSelectorQuery {
  /** 1-based page number. */
  page?: number;
  /** Page size requested by the host. */
  pageSize?: number;
  /** Free-text keyword; `undefined` means "no keyword filter". */
  q?: string;
  /** Status filter; `undefined` means "no status filter". */
  status?: string;
}

/** One page of directory results. */
export interface AgentSelectorPage {
  items: readonly AgentSelectorAgent[];
  totalItems: number;
  /** Page the directory actually returned (1-based). */
  page: number;
  pageSize: number;
}

/**
 * Injected agent directory.
 *
 * Implementations must reject (not resolve with an empty page) when the
 * underlying call fails: the rejection is surfaced through the hook `error`
 * state and the component retry affordance.
 */
export interface AgentSelectorDirectory {
  /** List agents for the given page/query. */
  list(query: AgentSelectorQuery): Promise<AgentSelectorPage>;
  /** Optional scope description, for example "all tenants" or "my team". */
  scopeLabel?: string;
}

/**
 * All user-facing copy used by the selector.
 *
 * Every key is required so a host cannot ship a half-localized control.
 * `statusLabels` maps raw `AgentSelectorAgent.status` values to display text.
 */
export interface AgentSelectorLabels {
  /** Heading of the control. */
  title: string;
  /** Placeholder and accessible name of the search input. */
  searchPlaceholder: string;
  /** Label of the submit button that runs the search. */
  searchAction: string;
  /** Accessible label of the selected-agent clear affordance. */
  clearSearch: string;
  /** Shown when the directory returns no agents at all. */
  empty: string;
  /** Shown when a keyword filter returns no agents. */
  emptyForQuery: string;
  /** Loading announcement. */
  loading: string;
  /** Error message shown when `list` rejects. */
  error: string;
  /** Retry button label. */
  retry: string;
  /** Load-more button label. */
  loadMore: string;
  /** Load-more button label while the next page is in flight. */
  loadingMore: string;
  /** Badge/prefix for the currently selected agent. */
  selected: string;
  /** Clear-selection button label. */
  clear: string;
  /** Explanation of the directory scope, rendered under the heading. */
  scopeHint: string;
  /** Accessible name of the result listbox. */
  listLabel: string;
  /**
   * Result count template. `{count}` is replaced with the matched total;
   * a template without the placeholder is rendered verbatim.
   */
  resultsSummary: string;
  /** Optional display mapping for raw agent status values. */
  statusLabels?: Readonly<Record<string, string>>;
}
