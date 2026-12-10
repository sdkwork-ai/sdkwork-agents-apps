/**
 * Connector discovery copy (en-US).
 *
 * Fragment path follows `I18N_SPEC.md` section 6.1:
 * `<locale>/<domain>/<capability>/<fragment>`. Key names stay identical across
 * locales; only the copy differs.
 */
export const agentsMpConnectorDiscoverEnUs = {
  "agents.discover.connector.title": "Connectors",
  "agents.discover.connector.hint": "Browse the MCP connector catalog",
  "agents.connector.title": "Connectors",
  "agents.connector.searchPlaceholder": "Search connectors, vendors, or capabilities",
  "agents.connector.searchLabel": "Search connectors",
  "agents.connector.allCategories": "All",
  "agents.connector.loading": "Loading connectors…",
  "agents.connector.empty": "No connectors match your search.",
  "agents.connector.loadFailed": "Connectors failed to load. Try again.",
  "agents.connector.unavailable": "This client has no connector catalog composed.",
  "agents.connector.retry": "Retry",
  "agents.connector.loadMore": "Load more",
  "agents.connector.detailTitle": "Connector details",
  "agents.connector.detailClose": "Close",
  "agents.connector.openHint": "View connector details",
  "agents.connector.featured": "Featured",
  "agents.connector.vendor": "By {{vendor}}",
  "agents.connector.servers": "Server mounts",
  "agents.connector.prompts": "{{count}} guided prompts",
  "agents.connector.homepage": "Homepage",
  "agents.connector.transport": "Transport: {{transport}}",
  "agents.connector.tagsLabel": "Tags",
  "agents.connector.back": "Back",
} as const;

export type AgentsMpConnectorDiscoverEnUsMessageKey = keyof typeof agentsMpConnectorDiscoverEnUs;
