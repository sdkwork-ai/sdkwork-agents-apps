/**
 * Skill discovery copy (en-US).
 *
 * Fragment path follows `I18N_SPEC.md` section 6.1:
 * `<locale>/<domain>/<capability>/<fragment>`. Key names stay identical across
 * locales; only the copy differs.
 */
export const agentsMpSkillDiscoverEnUs = {
  "agents.discover.skill.title": "Skills",
  "agents.discover.skill.hint": "Browse the skills marketplace",
  "agents.skill.title": "Skills",
  "agents.skill.searchPlaceholder": "Search skills, workflows, or tags",
  "agents.skill.searchLabel": "Search skills",
  "agents.skill.allCategories": "All",
  "agents.skill.loading": "Loading the skills marketplace…",
  "agents.skill.empty": "No skills match your search.",
  "agents.skill.loadFailed": "The skills marketplace failed to load. Try again.",
  "agents.skill.unavailable": "This client has no skills marketplace composed.",
  "agents.skill.retry": "Retry",
  "agents.skill.loadMore": "Load more",
  "agents.skill.detailTitle": "Skill details",
  "agents.skill.detailClose": "Close",
  "agents.skill.openHint": "View skill details",
  "agents.skill.installCount": "{{count}} installs",
  "agents.skill.version": "Version {{version}}",
  "agents.skill.tagsLabel": "Tags",
  "agents.skill.back": "Back",
} as const;

export type AgentsMpSkillDiscoverEnUsMessageKey = keyof typeof agentsMpSkillDiscoverEnUs;
