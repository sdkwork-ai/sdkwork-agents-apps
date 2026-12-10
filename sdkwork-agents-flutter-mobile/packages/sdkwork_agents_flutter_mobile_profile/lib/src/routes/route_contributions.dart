import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

/// Profile hub and settings route contributions.
///
/// The profile hub owns the fifth bottom-bar slot (我的); it is the mobile entry
/// for the pages that do not fit the bar. Settings is its last link and stays a
/// nested stack screen.
const List<AgentsRouteContribution> profileRouteContributions =
    <AgentsRouteContribution>[
  AgentsRouteContribution(
    id: agentsProfileIndexRouteId,
    surface: 'app',
    domain: 'agents',
    capability: 'profile',
    screen: 'index',
    titleKey: 'agents.mobile.tab.profile',
    auth: 'required',
    permissionHint: 'ai.agents.read',
    flutter: AgentsFlutterRoutePlacement(
      routeName: agentsProfileRouteName,
      tab: AgentsMobileTabId.profile,
      rootTab: true,
    ),
  ),
  AgentsRouteContribution(
    id: agentsSettingsIndexRouteId,
    surface: 'app',
    domain: 'agents',
    capability: 'settings',
    screen: 'index',
    titleKey: 'agents.mobile.tab.settings',
    auth: 'required',
    permissionHint: 'ai.agents.read',
    flutter: AgentsFlutterRoutePlacement(
      routeName: agentsSettingsRouteName,
    ),
  ),
];
