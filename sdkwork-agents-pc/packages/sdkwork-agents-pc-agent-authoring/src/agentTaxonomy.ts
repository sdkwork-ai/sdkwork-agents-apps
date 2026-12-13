/**
 * Professional agent taxonomy used by the agent creation and management
 * surfaces.
 *
 * Authority: the seeded `ai_agent_category` catalog generated from
 * `sdkwork-agents/scripts/agent-catalog/catalog.mjs`. A host that loads live
 * categories (the admin console reads the backend category API) passes them as
 * `AgentCategoryNode[]` to the creation flow; this constant is the documented
 * standalone default, mirroring the seeded two-level taxonomy so a client that
 * cannot reach the admin API still classifies agents professionally.
 *
 * Keep the codes in sync with the catalog seed: parent codes carry no agents,
 * leaves are the only assignable values.
 */

import { t } from './i18n';

export interface AgentCategoryNode {
  code: string;
  label: string;
  description: string;
  iconRef: string;
  children: AgentCategoryNode[];
}

export interface AgentCategoryLeaf {
  code: string;
  label: string;
  description: string;
  iconRef: string;
  parentCode: string;
  parentLabel: string;
}

/**
 * Builds one taxonomy node whose copy follows the host-projected language.
 *
 * `label` and `description` are accessors so a category renders in the language
 * active at read time; the stable identity of a node — `code`, `iconRef`, and
 * the child list — is plain data, which is what filtering and persistence use.
 */
function categoryNode(
  code: string,
  iconRef: string,
  children: readonly AgentCategoryNode[],
): AgentCategoryNode {
  return {
    code,
    get label(): string {
      return t(`agents.authoring.taxonomy.${code}.label`);
    },
    get description(): string {
      return t(`agents.authoring.taxonomy.${code}.description`);
    },
    iconRef,
    children: [...children],
  };
}

export const AGENT_CATEGORY_TAXONOMY: readonly AgentCategoryNode[] = [
  categoryNode('technology', 'Cpu', [
    categoryNode('engineering', 'Code2', []),
    categoryNode('data-ai', 'ChartNoAxesCombined', []),
    categoryNode('product', 'PenTool', []),
    categoryNode('local-execution', 'Package', []),
  ]),
  categoryNode('business', 'Briefcase', [
    categoryNode('marketing', 'Megaphone', []),
    categoryNode('sales', 'Handshake', []),
    categoryNode('operations', 'Workflow', []),
    categoryNode('ecommerce', 'ShoppingCart', []),
  ]),
  categoryNode('corporate', 'Building2', [
    categoryNode('finance', 'Calculator', []),
    categoryNode('legal', 'Scale', []),
    categoryNode('hr', 'Users', []),
    categoryNode('enterprise', 'Building', []),
  ]),
  categoryNode('education', 'GraduationCap', [
    categoryNode('education-k12', 'BookOpen', []),
    categoryNode('education-higher', 'University', []),
    categoryNode('education-training', 'Presentation', []),
  ]),
  categoryNode('health', 'HeartPulse', [
    categoryNode('healthcare', 'Stethoscope', []),
  ]),
  categoryNode('public-service', 'Landmark', [
    categoryNode('government', 'Landmark', []),
  ]),
  categoryNode('lifestyle', 'Compass', [
    categoryNode('travel', 'Plane', []),
    categoryNode('hospitality', 'BedDouble', []),
    categoryNode('restaurant', 'UtensilsCrossed', []),
    categoryNode('realestate', 'House', []),
  ]),
  categoryNode('content', 'Clapperboard', [
    categoryNode('writing', 'PenLine', []),
    categoryNode('media', 'Video', []),
  ]),
  categoryNode('industrial', 'Factory', [
    categoryNode('manufacturing', 'Factory', []),
    categoryNode('supply-chain', 'Truck', []),
  ]),
];

/** Flattens the two-level taxonomy into assignable leaf options. */
export function listAgentCategoryLeaves(
  taxonomy: readonly AgentCategoryNode[] = AGENT_CATEGORY_TAXONOMY,
): AgentCategoryLeaf[] {
  const leaves: AgentCategoryLeaf[] = [];
  for (const parent of taxonomy) {
    for (const child of parent.children) {
      leaves.push({
        code: child.code,
        label: child.label,
        description: child.description,
        iconRef: child.iconRef,
        parentCode: parent.code,
        parentLabel: parent.label,
      });
    }
  }
  return leaves;
}

/** Human-readable label for a category code, falling back to the raw code. */
export function agentCategoryLabel(code: string | undefined): string | undefined {
  if (!code) {
    return undefined;
  }
  return listAgentCategoryLeaves().find((leaf) => leaf.code === code)?.label ?? code;
}

/** True when the code is an assignable leaf of the professional taxonomy. */
export function isAgentCategoryCode(code: string | undefined): boolean {
  return Boolean(code && listAgentCategoryLeaves().some((leaf) => leaf.code === code));
}
