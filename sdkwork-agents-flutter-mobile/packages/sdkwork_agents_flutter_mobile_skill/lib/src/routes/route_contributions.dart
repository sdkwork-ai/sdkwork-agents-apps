import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

/// Skill discovery route contribution.
///
/// The 发现 hub links here; the route identity is owned by the shell package
/// (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 7).
const List<AgentsRouteContribution> skillRouteContributions =
    <AgentsRouteContribution>[
  AgentsRouteContribution(
    id: agentsSkillBrowseRouteId,
    surface: 'app',
    domain: 'agents',
    capability: 'skill',
    screen: 'browse',
    titleKey: 'agents.discover.skill.title',
    auth: 'required',
    flutter: AgentsFlutterRoutePlacement(
      routeName: agentsSkillBrowseRouteName,
    ),
  ),
];
