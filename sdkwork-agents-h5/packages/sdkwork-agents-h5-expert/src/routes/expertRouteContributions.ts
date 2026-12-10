import {
  DISCOVER_EXPERTS_PATH,
  EXPERT_BROWSE_ROUTE_ID,
  type AgentsH5RouteContribution,
} from "@sdkwork/agents-h5-shell";

export const expertRouteContributions: readonly AgentsH5RouteContribution[] = [
  {
    id: EXPERT_BROWSE_ROUTE_ID,
    surface: "app",
    domain: "agents",
    capability: "expert",
    screen: "browse",
    path: DISCOVER_EXPERTS_PATH,
    titleKey: "agents.discover.expert.title",
    auth: "required",
    presentation: { h5Mobile: "stack" },
  },
];
