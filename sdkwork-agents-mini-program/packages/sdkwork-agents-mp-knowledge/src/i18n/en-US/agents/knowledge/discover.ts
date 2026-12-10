/**
 * Knowledge discovery copy (en-US).
 *
 * Fragment path follows `I18N_SPEC.md` section 6.1:
 * `<locale>/<domain>/<capability>/<fragment>`. Key names stay identical across
 * locales; only the copy differs.
 */
export const agentsMpKnowledgeDiscoverEnUs = {
  "agents.discover.knowledge.title": "Knowledge",
  "agents.discover.knowledge.hint": "Browse and subscribe to knowledge bases",
  "agents.knowledge.title": "Knowledge",
  "agents.knowledge.searchPlaceholder": "Search knowledge bases, topics, or authors",
  "agents.knowledge.searchLabel": "Search knowledge bases",
  "agents.knowledge.loading": "Loading knowledge bases…",
  "agents.knowledge.empty": "No knowledge bases to browse yet.",
  "agents.knowledge.loadFailed": "Knowledge bases failed to load. Try again.",
  "agents.knowledge.unavailable": "This client has no knowledge service composed.",
  "agents.knowledge.retry": "Retry",
  "agents.knowledge.loadMore": "Load more",
  "agents.knowledge.subscribe": "Subscribe",
  "agents.knowledge.subscribed": "Subscribed",
  "agents.knowledge.subscribeFailed": "Subscription failed. Try again.",
  "agents.knowledge.subscribers": "{{count}} subscribers",
  "agents.knowledge.documents": "{{count}} documents",
  "agents.knowledge.author": "By {{author}}",
  "agents.knowledge.detailTitle": "Knowledge details",
  "agents.knowledge.detailClose": "Close",
  "agents.knowledge.openHint": "View knowledge details",
  "agents.knowledge.tagsLabel": "Tags",
  "agents.knowledge.back": "Back",
} as const;

export type AgentsMpKnowledgeDiscoverEnUsMessageKey =
  keyof typeof agentsMpKnowledgeDiscoverEnUs;
