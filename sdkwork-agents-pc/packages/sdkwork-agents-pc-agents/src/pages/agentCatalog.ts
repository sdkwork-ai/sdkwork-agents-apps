import type { AgentConfig } from '../services/AgentService';
import { listAgentCategoryLeaves } from '../services/agentTaxonomy';
import { t } from '../i18n';

/**
 * Market filters use the professional domain level of the agent taxonomy.
 *
 * A domain filter matches every agent whose leaf category belongs to that
 * domain, so the filter keeps working when a new specialty is seeded without
 * changing this list. The ids mirror `AGENT_CATEGORY_TAXONOMY` domains
 * (`specs/AGENTS_AGENT_KIND_AND_RUNTIME_SPEC.md` section 5).
 */
export const AGENT_MARKET_CATEGORIES = [
  { id: 'all', get label() { return t('agents.catalog.market.all'); } },
  { id: 'technology', get label() { return t('agents.catalog.market.technology'); } },
  { id: 'business', get label() { return t('agents.catalog.market.business'); } },
  { id: 'corporate', get label() { return t('agents.catalog.market.corporate'); } },
  { id: 'education', get label() { return t('agents.catalog.market.education'); } },
  { id: 'health', get label() { return t('agents.catalog.market.health'); } },
  { id: 'public-service', get label() { return t('agents.catalog.market.publicService'); } },
  { id: 'lifestyle', get label() { return t('agents.catalog.market.lifestyle'); } },
  { id: 'content', get label() { return t('agents.catalog.market.content'); } },
  { id: 'industrial', get label() { return t('agents.catalog.market.industrial'); } },
] as const;

export type AgentMarketCategoryId = typeof AGENT_MARKET_CATEGORIES[number]['id'];

const DOMAIN_BY_LEAF = new Map(
  listAgentCategoryLeaves().map((leaf) => [leaf.code, leaf.parentCode]),
);

export function filterMarketAgents(
  agents: readonly AgentConfig[],
  categoryId: AgentMarketCategoryId,
): AgentConfig[] {
  if (categoryId === 'all') {
    return [...agents];
  }
  return agents.filter((agent) => {
    const code = agent.categoryId;
    if (!code) {
      return false;
    }
    // An agent may reference a domain directly (legacy or admin-authored
    // records) or a leaf under it; both select under the domain filter.
    return code === categoryId || DOMAIN_BY_LEAF.get(code) === categoryId;
  });
}
