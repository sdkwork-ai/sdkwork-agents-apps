import { applyAgentsMiniProgramLocale, bootstrap } from "./runtime";
import { writeAppSdkSessionTokens } from "@sdkwork/agents-mp-core/session";
import {
  configureAgentsAppSdkBaseUrl,
  configureAgentsAppSdkBootstrapAccessToken,
  getAgentsAppSdkClient,
  getDriveAppSdkClient,
} from "@sdkwork/agents-mp-core/sdk";

export interface AgentsMiniProgramRuntimeOptions {
  appApiBaseUrl?: string;
  accessToken?: string;
  locale?: string;
}

export function bootstrapAgentsMiniProgram(options: AgentsMiniProgramRuntimeOptions = {}) {
  return bootstrap(options);
}

export function getAgentsMpSdkClient() {
  return getAgentsAppSdkClient();
}

export function getAgentsMpDriveSdkClient() {
  return getDriveAppSdkClient();
}

/** Clears the IAM session the settings page signs out of. */
export function clearAgentsMpSessionTokens(): void {
  writeAppSdkSessionTokens(null);
}

export { configureAgentsAppSdkBaseUrl, configureAgentsAppSdkBootstrapAccessToken };

/** Re-injects the locale after the user switches language on the settings page. */
export function applyAgentsMpLocale(locale: string): void {
  applyAgentsMiniProgramLocale(locale.toLowerCase().startsWith("en") ? "en-US" : "zh-CN");
}

export {
  AGENTS_MP_LOCALE_STORAGE_KEY,
  AGENTS_MP_THEME_STORAGE_KEY,
  applyAgentsMpTheme,
  readStoredString as readAgentsMpStoredString,
  resolveAgentsMpThemeClass,
  writeStoredString as writeAgentsMpStoredString,
  type AgentsMpThemePreference,
} from "./platformStores";

// Mini program composition root. Platform pages call these instead of building
// transport or re-implementing mapping/pagination.
export {
  createAgentsMpRuntimeServices,
  getAgentsMpRuntimeServices,
  resetAgentsMpRuntimeServices,
  type AgentsMpRuntimeServices,
} from "./services";
export {
  createRoutes,
  listRootPages,
  listSubpackages,
  type AgentsMpSubpackageDescriptor,
} from "./routes";
export { getAgentsMpWindowInsets, type AgentsMpHostAdapters } from "./hostAdapters";

// Settings composition (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3):
// the platform owns the catalog, runtime, and WeChat projection; the settings
// page only forwards intents.
export {
  createSdkworkSettingsRuntime,
  SdkworkBrowserSettingsStore,
  SdkworkMemorySettingsStore,
  type SdkworkSettingsStoreSnapshot,
  type SdkworkSettingsCatalog,
  type SdkworkSettingsQuery,
  type SdkworkSettingsRuntime,
  type SdkworkSettingsStorePort,
  type SdkworkStorageLike,
} from "@sdkwork/settings-core";
export {
  createSdkworkMiniProgramSettingsBinding,
  projectSdkworkMiniProgramSettings,
  type SdkworkMiniProgramSettingsBinding,
  type SdkworkMiniProgramSettingsModel,
} from "@sdkwork/settings-mini-program";
export {
  AGENTS_MP_SETTINGS_APP_ID,
  AGENTS_MP_SETTINGS_LOCALE_ID,
  AGENTS_MP_SETTINGS_THEME_ID,
  createAgentsMpSettingsBinding,
  createAgentsMpSettingsCatalog,
  createAgentsMpSettingsRuntime,
  createAgentsMpSettingsStorage,
  readAgentsMpSettingsShellValues,
  type AgentsMpSettingsModel,
  type AgentsMpStorageAdapter,
} from "./settings";

// Shell: route identity, bottom tabs, profile hub, and locale boundary.
export {
  AGENTS_MP_ASSETS_PAGE,
  AGENTS_MP_CONNECTOR_PAGE,
  AGENTS_MP_DISCOVER_PAGE,
  AGENTS_MP_EXPERT_PAGE,
  AGENTS_MP_INSPIRATION_PAGE,
  AGENTS_MP_KNOWLEDGE_PAGE,
  AGENTS_MP_PROFILE_LINKS,
  AGENTS_MP_PROFILE_PAGE_URL,
  AGENTS_MP_SKILL_PAGE,
  AGENTS_MP_TABS,
  getAgentsMpShellLocale,
  resolveAgentsMpProfileLinks,
  resolveAgentsMpTabBarItems,
  resolveAgentsMpTabByRouteId,
  shellMpRouteContributions,
  translateAgentsMpShellText,
  type AgentsMpProfileLinkItem,
  type AgentsMpTabBarItem,
  type AgentsMpTabDescriptor,
  type AgentsMpTabId,
  type AgentsMpRouteContribution,
} from "@sdkwork/agents-mp-shell";

// Commons: design tokens and list/screen state primitives.
export { agentsMpTokens, resolveAgentsMpScreenStatus } from "@sdkwork/agents-mp-commons";

// Agents capability.
export {
  createAgentCatalogService,
  resolveAgentsMpCatalogScreenState,
  agentsMpCatalogFragments,
  type AgentCatalogService,
  type AgentsMpCatalogItem,
  type AgentsMpCatalogPage,
} from "@sdkwork/agents-mp-agents";

// Conversation capability.
export {
  createAgentsMpConversationService,
  initialAgentsMpConversationState,
  clearAgentsMpConversationState,
  nextAgentsMpLocalMessageId,
  appendAgentsMpMessageText,
  appendAgentsMpMessageReasoning,
  applyAgentsMpToolEventToMessage,
  finishAgentsMpMessage,
  translateAgentsMpConversationText,
  type AgentsMpConversationMessage,
  type AgentsMpConversationService,
  type AgentsMpConversationSession,
  type AgentsMpConversationStateSlice,
} from "@sdkwork/agents-mp-conversation";

// Library capability.
export {
  createAgentsMpLibraryService,
  filterAgentsMpLibraryFiles,
  translateAgentsMpLibraryText,
  type AgentsMpLibraryFile,
  type AgentsMpLibraryService,
} from "@sdkwork/agents-mp-library";

// Projects capability.
export {
  createAgentsMpProjectsService,
  filterAgentsMpProjects,
  translateAgentsMpProjectsText,
  type AgentsMpProjectSummary,
  type AgentsMpProjectsService,
} from "@sdkwork/agents-mp-projects";

// Knowledge discovery capability (`app.agents.knowledge.browse`).
export {
  applyAgentsMpKnowledgeSubscription,
  createAgentsMpKnowledgeService,
  createUnavailableAgentsMpKnowledgeService,
  filterAgentsMpKnowledgeItems,
  getAgentsMpKnowledgeLocale,
  mapAgentsMpKnowledgeItem,
  translateAgentsMpKnowledgeText,
  type AgentsMpKnowledgeItem,
  type AgentsMpKnowledgePage,
  type AgentsMpKnowledgeService,
} from "@sdkwork/agents-mp-knowledge";

// Expert discovery capability (`app.agents.expert.browse`).
export {
  AGENTS_MP_EXPERT_CONVERSATION_AGENT_STORAGE_KEY,
  createAgentsMpExpertService,
  createUnavailableAgentsMpExpertService,
  filterAgentsMpExperts,
  getAgentsMpExpertLocale,
  mapAgentsMpExpertCard,
  resolveAgentsMpExpertDescription,
  resolveAgentsMpExpertLabel,
  translateAgentsMpExpertText,
  type AgentsMpExpertCard,
  type AgentsMpExpertDetail,
  type AgentsMpExpertDivision,
  type AgentsMpExpertService,
} from "@sdkwork/agents-mp-expert";

// Skill discovery capability (`app.agents.skill.browse`).
export {
  createAgentsMpSkillService,
  createUnavailableAgentsMpSkillService,
  filterAgentsMpSkills,
  getAgentsMpSkillLocale,
  mapAgentsMpSkillCard,
  translateAgentsMpSkillText,
  type AgentsMpSkillCard,
  type AgentsMpSkillCategory,
  type AgentsMpSkillService,
} from "@sdkwork/agents-mp-skill";

// Connector discovery capability (`app.agents.connector.browse`).
export {
  createAgentsMpConnectorService,
  createUnavailableAgentsMpConnectorService,
  filterAgentsMpConnectors,
  getAgentsMpConnectorLocale,
  mapAgentsMpConnectorCard,
  translateAgentsMpConnectorText,
  type AgentsMpConnectorCard,
  type AgentsMpConnectorCategory,
  type AgentsMpConnectorDetail,
  type AgentsMpConnectorService,
} from "@sdkwork/agents-mp-connector";

// Automation capability.
export {
  createAgentsMpAutomationService,
  filterAgentsMpTasks,
  translateAgentsMpAutomationText,
  type AgentsMpAutomationService,
  type AgentsMpTaskSummary,
} from "@sdkwork/agents-mp-automation";

// M1 primary-surface capabilities (inspiration, creative, assets, membership,
// profile). Their transports and device ports are composed in `services.ts`.
export {
  AGENTS_MP_CREATIVE_ASPECT_SIZES,
  AGENTS_MP_CREATIVE_MAX_RUNS,
  createAgentsMpAssetsService,
  createAgentsMpCreativeService,
  createAgentsMpInspirationService,
  createAgentsMpMembershipService,
  createAgentsMpProfileService,
  groupAgentsMpAssetsByDate,
  type AgentsMpAssetGroup,
  type AgentsMpAssetItem,
  type AgentsMpAssetKind,
  type AgentsMpAssetsService,
  type AgentsMpCreativeAspect,
  type AgentsMpCreativeAvailability,
  type AgentsMpCreativeCatalog,
  type AgentsMpCreativeMedia,
  type AgentsMpCreativeModality,
  type AgentsMpCreativeRun,
  type AgentsMpCreativeService,
  type AgentsMpCreativeTool,
  type AgentsMpInspirationItem,
  type AgentsMpInspirationService,
  type AgentsMpMembershipCatalog,
  type AgentsMpMembershipService,
  type AgentsMpProfileService,
  type AgentsMpProfileSnapshot,
} from "@sdkwork/agents-mp-core/capabilities";
