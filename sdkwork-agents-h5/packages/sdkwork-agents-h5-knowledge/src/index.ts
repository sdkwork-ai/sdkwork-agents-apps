export { KnowledgeBrowseScreen } from "./screens/KnowledgeBrowseScreen";
export type { KnowledgeBrowseScreenProps } from "./screens/KnowledgeBrowseScreen";

export { KnowledgeService } from "./services/KnowledgeService";
export type { KnowledgeCatalogResult } from "./services/KnowledgeService";
export {
  configureKnowledgeCatalogPort,
  getKnowledgeCatalogPort,
  isKnowledgeCatalogPortConfigured,
  resetKnowledgeCatalogPort,
} from "./services/knowledgePort";
export type { KnowledgeCatalogPort } from "./services/knowledgePort";

export { knowledgeRouteContributions } from "./routes/knowledgeRouteContributions";

export {
  AGENTS_KNOWLEDGE_MESSAGES,
  DEFAULT_AGENTS_KNOWLEDGE_LOCALE,
  configureAgentsKnowledgeLocale,
  getAgentsKnowledgeLocale,
  normalizeAgentsKnowledgeLocale,
  translateAgentsKnowledgeText,
} from "./i18n";
export type { AgentsKnowledgeLocale, AgentsKnowledgeMessageKey } from "./i18n";

export type {
  KnowledgeCatalogItem,
  KnowledgeCatalogPage,
  KnowledgeCatalogRequest,
} from "./types";
