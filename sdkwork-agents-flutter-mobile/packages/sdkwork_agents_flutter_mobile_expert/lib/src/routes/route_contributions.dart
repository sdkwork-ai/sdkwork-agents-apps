import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

/// Expert discovery route contribution.
///
/// The 发现 hub links here; the route identity is owned by the shell package
/// (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 7). The conversation
/// hand-off reuses the existing `app.agents.conversation.chat` route.
const List<AgentsRouteContribution> expertRouteContributions =
    <AgentsRouteContribution>[
  AgentsRouteContribution(
    id: agentsExpertBrowseRouteId,
    surface: 'app',
    domain: 'agents',
    capability: 'expert',
    screen: 'browse',
    titleKey: 'agents.discover.expert.title',
    auth: 'required',
    permissionHint: 'ai.agents.read',
    flutter: AgentsFlutterRoutePlacement(
      routeName: agentsExpertBrowseRouteName,
    ),
  ),
];
