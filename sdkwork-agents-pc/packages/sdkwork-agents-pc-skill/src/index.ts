export { SkillView } from "./SkillView";
export type { SkillViewProps } from "./SkillView";

export { SkillService } from "./services/SkillService";
export type { SkillCatalogResult } from "./services/SkillService";
export {
  configureSkillCatalogPort,
  getSkillCatalogPort,
  isSkillCatalogPortConfigured,
  resetSkillCatalogPort,
} from "./services/skillPort";
export type { SkillCatalogPort } from "./services/skillPort";

export {
  AGENTS_PC_SKILL_MESSAGES,
  DEFAULT_AGENTS_PC_SKILL_LOCALE,
  configureAgentsPcSkillLocale,
  getAgentsPcSkillLocale,
  normalizeAgentsPcSkillLocale,
  translateAgentsPcSkillText,
} from "./i18n";
export type { AgentsPcSkillLocale, AgentsPcSkillMessageKey } from "./i18n";

export type {
  SkillCard,
  SkillCatalogPage,
  SkillCatalogRequest,
  SkillCategory,
} from "./types";
