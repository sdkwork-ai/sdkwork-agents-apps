/**
 * Expert discovery copy (en-US).
 *
 * Fragment path follows `I18N_SPEC.md` section 6.1:
 * `<locale>/<domain>/<capability>/<fragment>`. Key names stay identical across
 * locales; only the copy differs.
 */
export const agentsMpExpertDiscoverEnUs = {
  "agents.discover.expert.title": "Experts",
  "agents.discover.expert.hint": "Browse experts and start a chat",
  "agents.expert.title": "Experts",
  "agents.expert.searchPlaceholder": "Search experts, divisions, or skills",
  "agents.expert.searchLabel": "Search experts",
  "agents.expert.allDivisions": "All divisions",
  "agents.expert.loading": "Loading experts…",
  "agents.expert.empty": "No experts match your search.",
  "agents.expert.loadFailed": "Experts failed to load. Try again.",
  "agents.expert.unavailable": "This client has no expert catalog composed.",
  "agents.expert.retry": "Retry",
  "agents.expert.loadMore": "Load more",
  "agents.expert.detailTitle": "Expert details",
  "agents.expert.detailClose": "Close",
  "agents.expert.openHint": "View expert details",
  "agents.expert.startChat": "Start chat",
  "agents.expert.persona": "Expert persona",
  "agents.expert.personaLoading": "Loading expert persona…",
  "agents.expert.personaUnavailable": "The expert persona could not be loaded.",
  "agents.expert.expertCount": "{{count}} experts",
  "agents.expert.tagsLabel": "Tags",
  "agents.expert.back": "Back",
} as const;

export type AgentsMpExpertDiscoverEnUsMessageKey = keyof typeof agentsMpExpertDiscoverEnUs;
