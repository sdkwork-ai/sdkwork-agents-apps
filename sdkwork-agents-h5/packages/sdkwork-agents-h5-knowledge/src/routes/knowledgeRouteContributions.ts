import {
  KNOWLEDGE_BROWSE_ROUTE_ID,
  KNOWLEDGE_PATH,
  type AgentsH5RouteContribution,
} from "@sdkwork/agents-h5-shell";

export const knowledgeRouteContributions: readonly AgentsH5RouteContribution[] = [
  {
    id: KNOWLEDGE_BROWSE_ROUTE_ID,
    surface: "app",
    domain: "agents",
    capability: "knowledge",
    screen: "browse",
    path: KNOWLEDGE_PATH,
    titleKey: "agents.discover.knowledge.title",
    auth: "required",
    presentation: { h5Mobile: "stack" },
  },
];
