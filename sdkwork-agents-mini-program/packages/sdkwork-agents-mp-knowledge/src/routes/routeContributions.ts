import {
  AGENTS_MP_KNOWLEDGE_BROWSE_ROUTE_ID,
  AGENTS_MP_KNOWLEDGE_PAGE,
  type AgentsMpRouteContribution,
} from "@sdkwork/agents-mp-shell";

/**
 * Knowledge discovery route contribution.
 *
 * Route ids and page paths are owned by the shell package so every client root
 * declares the same identity (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md`
 * section 7); the knowledgebase transport behind the page is composed in the
 * application root.
 */
export const knowledgeMpRouteContributions: AgentsMpRouteContribution[] = [
  {
    id: AGENTS_MP_KNOWLEDGE_BROWSE_ROUTE_ID,
    surface: "app",
    domain: "agents",
    capability: "knowledge",
    screen: "browse",
    titleKey: "agents.discover.knowledge.title",
    auth: "required",
    miniProgram: { rootPackage: true, pagePath: AGENTS_MP_KNOWLEDGE_PAGE },
  },
];
