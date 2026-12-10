import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

/// Connector discovery route contribution.
///
/// The 发现 hub links here; the route identity is owned by the shell package
/// (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 7).
const List<AgentsRouteContribution> connectorRouteContributions =
    <AgentsRouteContribution>[
  AgentsRouteContribution(
    id: agentsConnectorBrowseRouteId,
    surface: 'app',
    domain: 'agents',
    capability: 'connector',
    screen: 'browse',
    titleKey: 'agents.discover.connector.title',
    auth: 'required',
    flutter: AgentsFlutterRoutePlacement(
      routeName: agentsConnectorBrowseRouteName,
    ),
  ),
];
