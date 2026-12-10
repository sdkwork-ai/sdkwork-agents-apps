/// Canonical route identities for the Agents mobile surfaces.
///
/// Authority: `APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 7 — a route id
/// is `<surface>.<domain>.<capability>.<screen>`, and client roots align on
/// route identity rather than on identical physical paths. The literals below
/// are exactly the ones the PC, H5, and mini program roots declare; Flutter
/// route names are free to differ because each root owns its own navigation
/// stack.
///
/// The shell package owns this vocabulary so no capability package has to
/// depend on a sibling capability.
library;

// --- Route ids (aligned with PC, H5, mini program, and HarmonyOS) -----------

const String agentsConversationChatRouteId = 'app.agents.conversation.chat';
const String agentsConversationListRouteId = 'app.agents.conversation.list';
const String agentsCatalogListRouteId = 'app.agents.catalog.list';
const String agentsCatalogEditorRouteId = 'app.agents.catalog.editor';
const String agentsDiscoverIndexRouteId = 'app.agents.discover.index';
const String agentsKnowledgeBrowseRouteId = 'app.agents.knowledge.browse';
const String agentsExpertBrowseRouteId = 'app.agents.expert.browse';
const String agentsSkillBrowseRouteId = 'app.agents.skill.browse';
const String agentsConnectorBrowseRouteId = 'app.agents.connector.browse';
const String agentsInspirationDiscoverRouteId =
    'app.agents.inspiration.discover';
const String agentsCreativeStudioRouteId = 'app.agents.creative.studio';
const String agentsAssetsListRouteId = 'app.agents.assets.list';
const String agentsAssetsDetailRouteId = 'app.agents.assets.detail';
const String agentsCanvasBoardRouteId = 'app.agents.canvas.board';
const String agentsMembershipCatalogRouteId = 'app.agents.membership.catalog';
const String agentsProfileIndexRouteId = 'app.agents.profile.index';
const String agentsLibraryListRouteId = 'app.agents.library.list';
const String agentsAutomationIndexRouteId = 'app.agents.automation.index';
const String agentsProjectsListRouteId = 'app.agents.projects.list';
const String agentsSettingsIndexRouteId = 'app.agents.settings.index';

// --- Physical Flutter route names ------------------------------------------

const String agentsConversationRouteName = '/conversation';
const String agentsConversationHistoryRouteName = '/conversation/history';
const String agentsCatalogRouteName = '/agents';
const String agentsCatalogEditorRouteName = '/agents/editor';
const String agentsDiscoverRouteName = '/discover';
const String agentsKnowledgeBrowseRouteName = '/discover/knowledge';
const String agentsExpertBrowseRouteName = '/discover/experts';
const String agentsSkillBrowseRouteName = '/discover/skills';
const String agentsConnectorBrowseRouteName = '/discover/connectors';
const String agentsInspirationRouteName = '/inspiration';
const String agentsCreativeRouteName = '/creative';
const String agentsAssetsRouteName = '/assets';
const String agentsAssetsDetailRouteName = '/assets/detail';
const String agentsCanvasRouteName = '/canvas';
const String agentsMembershipRouteName = '/membership';
const String agentsProfileRouteName = '/profile';
const String agentsLibraryRouteName = '/library';
const String agentsAutomationRouteName = '/automation';
const String agentsProjectsRouteName = '/projects';
const String agentsSettingsRouteName = '/settings';

/// The four route-id segments a contribution must decompose into.
class AgentsRouteSegments {
  const AgentsRouteSegments({
    required this.surface,
    required this.domain,
    required this.capability,
    required this.screen,
  });

  final String surface;
  final String domain;
  final String capability;
  final String screen;

  /// `id == [surface, domain, capability, screen].join('.')`
  String get id => <String>[surface, domain, capability, screen].join('.');
}

/// Verifies that a contribution id decomposes into its own segment fields.
bool isAlignedAgentsRouteId(String id, AgentsRouteSegments segments) {
  return id == segments.id;
}
