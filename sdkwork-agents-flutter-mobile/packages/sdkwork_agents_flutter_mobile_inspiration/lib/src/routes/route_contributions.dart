import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

/// Inspiration route contribution.
///
/// 灵感 is reached from the 发现 hub, not from the bottom bar: the bar keeps one
/// slot for the hub itself (`specs/client-page-parity.spec.json`
/// `navigation.mobileBottomTabs`).
const List<AgentsRouteContribution> inspirationRouteContributions =
    <AgentsRouteContribution>[
  AgentsRouteContribution(
    id: agentsInspirationDiscoverRouteId,
    surface: 'app',
    domain: 'agents',
    capability: 'inspiration',
    screen: 'discover',
    titleKey: 'agents.mobile.tab.inspiration',
    auth: 'required',
    permissionHint: 'ai.agents.read',
    flutter: const AgentsFlutterRoutePlacement(
      routeName: agentsInspirationRouteName,
    ),
  ),
];
