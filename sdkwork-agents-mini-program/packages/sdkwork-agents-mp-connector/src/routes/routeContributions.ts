import {
  AGENTS_MP_CONNECTOR_BROWSE_ROUTE_ID,
  AGENTS_MP_CONNECTOR_PAGE,
  type AgentsMpRouteContribution,
} from "@sdkwork/agents-mp-shell";

/**
 * Connector discovery route contribution.
 *
 * Route ids and page paths are owned by the shell package so every client root
 * declares the same identity (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md`
 * section 7); the MCP App SDK transport behind the page is composed in the
 * application root.
 */
export const connectorMpRouteContributions: AgentsMpRouteContribution[] = [
  {
    id: AGENTS_MP_CONNECTOR_BROWSE_ROUTE_ID,
    surface: "app",
    domain: "agents",
    capability: "connector",
    screen: "browse",
    titleKey: "agents.discover.connector.title",
    auth: "required",
    miniProgram: { rootPackage: true, pagePath: AGENTS_MP_CONNECTOR_PAGE },
  },
];
