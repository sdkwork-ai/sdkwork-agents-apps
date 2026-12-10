export { KnowledgeView } from "./KnowledgeView";
export type { KnowledgeViewProps } from "./KnowledgeView";

export { KnowledgeService } from "./services/KnowledgeService";
export type { KnowledgeCatalogResult } from "./services/KnowledgeService";
export {
  configureKnowledgeCatalogPort,
  getKnowledgeCatalogPort,
  isKnowledgeCatalogPortConfigured,
  resetKnowledgeCatalogPort,
} from "./services/knowledgePort";
export type { KnowledgeCatalogPort } from "./services/knowledgePort";

export {
  AGENTS_PC_KNOWLEDGE_MESSAGES,
  DEFAULT_AGENTS_PC_KNOWLEDGE_LOCALE,
  configureAgentsPcKnowledgeLocale,
  getAgentsPcKnowledgeLocale,
  normalizeAgentsPcKnowledgeLocale,
  translateAgentsPcKnowledgeText,
} from "./i18n";
export type {
  AgentsPcKnowledgeLocale,
  AgentsPcKnowledgeMessageKey,
} from "./i18n";

export type {
  KnowledgeCatalogItem,
  KnowledgeCatalogPage,
  KnowledgeCatalogRequest,
} from "./types";
