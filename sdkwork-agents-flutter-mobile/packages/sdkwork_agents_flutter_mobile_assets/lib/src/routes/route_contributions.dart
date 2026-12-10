import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

/// Asset library and detail route contributions.
///
/// 资产 is reached from 我的 (`navigation.mobileProfileLinks` in
/// `specs/client-page-parity.spec.json`): the content library is an account
/// surface, not a bottom-bar slot. The detail surface stays a first-class stack
/// route so a deep link and a library tap resolve the same page.
const List<AgentsRouteContribution> assetsRouteContributions =
    <AgentsRouteContribution>[
  AgentsRouteContribution(
    id: agentsAssetsListRouteId,
    surface: 'app',
    domain: 'agents',
    capability: 'assets',
    screen: 'list',
    titleKey: 'agents.mobile.tab.assets',
    auth: 'required',
    permissionHint: 'ai.agents.read',
    flutter: const AgentsFlutterRoutePlacement(
      routeName: agentsAssetsRouteName,
    ),
  ),
  AgentsRouteContribution(
    id: agentsAssetsDetailRouteId,
    surface: 'app',
    domain: 'agents',
    capability: 'assets',
    screen: 'detail',
    titleKey: 'agents.mobile.assets.detailTitle',
    auth: 'required',
    permissionHint: 'ai.agents.read',
    flutter: const AgentsFlutterRoutePlacement(
      routeName: agentsAssetsDetailRouteName,
    ),
  ),
];
