import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

/// Knowledge discovery route contribution.
///
/// The 发现 hub links here; the route identity is owned by the shell package so
/// every client root declares the same `<surface>.<domain>.<capability>.<screen>`
/// id (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 7).
const List<AgentsRouteContribution> knowledgeRouteContributions =
    <AgentsRouteContribution>[
  AgentsRouteContribution(
    id: agentsKnowledgeBrowseRouteId,
    surface: 'app',
    domain: 'agents',
    capability: 'knowledge',
    screen: 'browse',
    titleKey: 'agents.discover.knowledge.title',
    auth: 'required',
    flutter: AgentsFlutterRoutePlacement(
      routeName: agentsKnowledgeBrowseRouteName,
    ),
  ),
];
