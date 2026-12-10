import {
  SKILL_BROWSE_ROUTE_ID,
  SKILLS_PATH,
  type AgentsH5RouteContribution,
} from "@sdkwork/agents-h5-shell";

export const skillRouteContributions: readonly AgentsH5RouteContribution[] = [
  {
    id: SKILL_BROWSE_ROUTE_ID,
    surface: "app",
    domain: "agents",
    capability: "skill",
    screen: "browse",
    path: SKILLS_PATH,
    titleKey: "agents.discover.skill.title",
    auth: "required",
    presentation: { h5Mobile: "stack" },
  },
];
