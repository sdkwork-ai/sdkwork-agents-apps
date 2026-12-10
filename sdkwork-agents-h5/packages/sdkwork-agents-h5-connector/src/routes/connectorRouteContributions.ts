import {
  CONNECTOR_BROWSE_ROUTE_ID,
  CONNECTORS_PATH,
  type AgentsH5RouteContribution,
} from "@sdkwork/agents-h5-shell";

export const connectorRouteContributions: readonly AgentsH5RouteContribution[] = [
  {
    id: CONNECTOR_BROWSE_ROUTE_ID,
    surface: "app",
    domain: "agents",
    capability: "connector",
    screen: "browse",
    path: CONNECTORS_PATH,
    titleKey: "agents.discover.connector.title",
    auth: "required",
    presentation: { h5Mobile: "stack" },
  },
];
