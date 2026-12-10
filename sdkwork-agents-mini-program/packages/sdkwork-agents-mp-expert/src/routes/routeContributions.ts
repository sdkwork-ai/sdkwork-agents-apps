import {
  AGENTS_MP_EXPERT_BROWSE_ROUTE_ID,
  AGENTS_MP_EXPERT_PAGE,
  type AgentsMpRouteContribution,
} from "@sdkwork/agents-mp-shell";

/**
 * Expert discovery route contribution.
 *
 * Route ids and page paths are owned by the shell package so every client root
 * declares the same identity (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md`
 * section 7); the Agents app SDK expert read contract behind the page is
 * composed in the application root.
 */
export const expertMpRouteContributions: AgentsMpRouteContribution[] = [
  {
    id: AGENTS_MP_EXPERT_BROWSE_ROUTE_ID,
    surface: "app",
    domain: "agents",
    capability: "expert",
    screen: "browse",
    titleKey: "agents.discover.expert.title",
    auth: "required",
    miniProgram: { rootPackage: true, pagePath: AGENTS_MP_EXPERT_PAGE },
  },
];
