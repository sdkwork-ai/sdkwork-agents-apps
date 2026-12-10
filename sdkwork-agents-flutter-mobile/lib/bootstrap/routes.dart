import 'package:sdkwork_agents_flutter_mobile_agents/sdkwork_agents_flutter_mobile_agents.dart';
import 'package:sdkwork_agents_flutter_mobile_assets/sdkwork_agents_flutter_mobile_assets.dart';
import 'package:sdkwork_agents_flutter_mobile_automation/sdkwork_agents_flutter_mobile_automation.dart';
import 'package:sdkwork_agents_flutter_mobile_canvas/sdkwork_agents_flutter_mobile_canvas.dart';
import 'package:sdkwork_agents_flutter_mobile_conversation/sdkwork_agents_flutter_mobile_conversation.dart';
import 'package:sdkwork_agents_flutter_mobile_connector/sdkwork_agents_flutter_mobile_connector.dart';
import 'package:sdkwork_agents_flutter_mobile_creative/sdkwork_agents_flutter_mobile_creative.dart';
import 'package:sdkwork_agents_flutter_mobile_expert/sdkwork_agents_flutter_mobile_expert.dart';
import 'package:sdkwork_agents_flutter_mobile_inspiration/sdkwork_agents_flutter_mobile_inspiration.dart';
import 'package:sdkwork_agents_flutter_mobile_knowledge/sdkwork_agents_flutter_mobile_knowledge.dart';
import 'package:sdkwork_agents_flutter_mobile_library/sdkwork_agents_flutter_mobile_library.dart';
import 'package:sdkwork_agents_flutter_mobile_membership/sdkwork_agents_flutter_mobile_membership.dart';
import 'package:sdkwork_agents_flutter_mobile_profile/sdkwork_agents_flutter_mobile_profile.dart';
import 'package:sdkwork_agents_flutter_mobile_projects/sdkwork_agents_flutter_mobile_projects.dart';
import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';
import 'package:sdkwork_agents_flutter_mobile_skill/sdkwork_agents_flutter_mobile_skill.dart';

/// Route assembly for the Agents Flutter mobile root.
///
/// Capability packages publish contributions; this root concatenates and
/// validates them. The shell package owns the tab order and the profile-link
/// set, so [assertAgentsMobileNavigationAligned] and
/// [assertSdkworkAgentsRouteRegistryMatchesTabs] are the two assertions that
/// keep the bottom bar, the registry, and the profile hub from drifting
/// (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` sections 5 and 7).
class AgentsMobileRoutes {
  const AgentsMobileRoutes({
    required this.contributions,
    required this.registrations,
    required this.tabs,
  });

  final List<AgentsRouteContribution> contributions;
  final List<SdkworkAgentsRouteRegistration> registrations;
  final List<AgentsMobileTabDescriptor> tabs;
}

List<AgentsRouteContribution> createAgentsRouteContributions() {
  // Bottom-bar contributions must appear in bar order among themselves
  // (conversation, catalog, creative, discover, profile) because the route
  // registry derives the tab order from this list. Nested stack contributions
  // are filtered out of the tab list, so their position is free.
  return <AgentsRouteContribution>[
    ...conversationRouteContributions,
    ...agentsCatalogRouteContributions,
    ...creativeRouteContributions,
    _discoverHubRouteContribution,
    ...profileRouteContributions,
    ...knowledgeRouteContributions,
    ...expertRouteContributions,
    ...skillRouteContributions,
    ...connectorRouteContributions,
    ...inspirationRouteContributions,
    ...assetsRouteContributions,
    ...canvasRouteContributions,
    ...membershipRouteContributions,
    ...libraryRouteContributions,
    ...automationRouteContributions,
    ...projectsRouteContributions,
  ];
}

/// The 发现 hub is navigation composition owned by the root itself: no
/// capability package renders it, so its contribution lives here
/// (`specs/discovery-capabilities.spec.json` -> `hub`).
const AgentsRouteContribution _discoverHubRouteContribution =
    AgentsRouteContribution(
      id: agentsDiscoverIndexRouteId,
      surface: 'app',
      domain: 'agents',
      capability: 'discover',
      screen: 'index',
      titleKey: 'agents.mobile.tab.discover',
      auth: 'required',
      flutter: AgentsFlutterRoutePlacement(
        routeName: agentsDiscoverRouteName,
        tab: AgentsMobileTabId.discover,
        rootTab: true,
      ),
    );

AgentsMobileRoutes createRoutes() {
  final contributions = createAgentsRouteContributions();
  assertAgentsMobileNavigationAligned(contributions);

  final registrations = createSdkworkAgentsRouteRegistry(contributions);
  assertSdkworkAgentsRouteRegistryMatchesTabs(registrations);

  return AgentsMobileRoutes(
    contributions: contributions,
    registrations: registrations,
    tabs: agentsMobileTabs,
  );
}
