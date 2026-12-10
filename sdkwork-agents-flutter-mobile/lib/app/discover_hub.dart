import 'package:flutter/material.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';
import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

/// One declared 发现 hub entry.
///
/// The hub is navigation composition only (`specs/discovery-capabilities.spec.json`):
/// it declares a route identity, a localized title, and a glyph — never
/// capability data. Each row's owning capability package renders the surface.
class AgentsDiscoverEntry {
  const AgentsDiscoverEntry({
    required this.id,
    required this.routeId,
    required this.routeName,
    required this.titleKey,
    required this.icon,
  });

  final String id;
  final String routeId;
  final String routeName;
  final String titleKey;
  final IconData icon;
}

/// One white cell block of the 发现 hub.
///
/// Grouping is expressed by the block a row belongs to, not by a section
/// heading (`specs/discovery-capabilities.spec.json` `groups`). Blocks, in order:
/// 灵感 / 知识库 / 能力(专家、技能、连接器).
class AgentsDiscoverGroup {
  const AgentsDiscoverGroup({required this.id, required this.entries});

  final String id;
  final List<AgentsDiscoverEntry> entries;
}

/// Declared 发现 blocks, in the contract order.
///
/// 灵感 moved from the bottom bar into this hub; 资产 moved into 我的, so the hub
/// stays discovery-only (`specs/client-page-parity.spec.json`
/// `navigation.mobileBottomTabs`).
const List<AgentsDiscoverGroup> agentsDiscoverGroups = <AgentsDiscoverGroup>[
  AgentsDiscoverGroup(
    id: 'inspiration',
    entries: <AgentsDiscoverEntry>[
      AgentsDiscoverEntry(
        id: 'inspiration',
        routeId: agentsInspirationDiscoverRouteId,
        routeName: agentsInspirationRouteName,
        titleKey: 'agents.mobile.tab.inspiration',
        icon: Icons.explore_outlined,
      ),
    ],
  ),
  AgentsDiscoverGroup(
    id: 'knowledge',
    entries: <AgentsDiscoverEntry>[
      AgentsDiscoverEntry(
        id: 'knowledge',
        routeId: agentsKnowledgeBrowseRouteId,
        routeName: agentsKnowledgeBrowseRouteName,
        titleKey: 'agents.discover.knowledge.title',
        icon: Icons.menu_book_outlined,
      ),
    ],
  ),
  AgentsDiscoverGroup(
    id: 'capabilities',
    entries: <AgentsDiscoverEntry>[
      AgentsDiscoverEntry(
        id: 'expert',
        routeId: agentsExpertBrowseRouteId,
        routeName: agentsExpertBrowseRouteName,
        titleKey: 'agents.discover.expert.title',
        icon: Icons.groups_outlined,
      ),
      AgentsDiscoverEntry(
        id: 'skill',
        routeId: agentsSkillBrowseRouteId,
        routeName: agentsSkillBrowseRouteName,
        titleKey: 'agents.discover.skill.title',
        icon: Icons.extension_outlined,
      ),
      AgentsDiscoverEntry(
        id: 'connector',
        routeId: agentsConnectorBrowseRouteId,
        routeName: agentsConnectorBrowseRouteName,
        titleKey: 'agents.discover.connector.title',
        icon: Icons.hub_outlined,
      ),
    ],
  ),
];

/// Flat entry list in group order; kept for hosts/tests that only need entries.
final List<AgentsDiscoverEntry> agentsDiscoverEntries = <AgentsDiscoverEntry>[
  for (final AgentsDiscoverGroup group in agentsDiscoverGroups)
    ...group.entries,
];

/// The 发现 tab root (`app.agents.discover.index`).
class AgentsDiscoverHubScreen extends StatelessWidget {
  const AgentsDiscoverHubScreen({
    super.key,
    required this.translate,
    required this.onOpenEntry,
    this.profileAction,
  });

  final String Function(String key) translate;
  final ValueChanged<AgentsDiscoverEntry> onOpenEntry;

  /// Accessible profile action every bottom tab exposes.
  final Widget? profileAction;

  @override
  Widget build(BuildContext context) {
    final action = profileAction;
    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: Column(
        children: <Widget>[
          SdkworkAgentsMobileAppBar(
            title: translate('agents.mobile.tab.discover'),
            actions: <Widget>[if (action != null) action],
          ),
          Expanded(
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(
                SdkworkAgentsFlutterTokens.spacingMd,
                SdkworkAgentsFlutterTokens.spacingSm,
                SdkworkAgentsFlutterTokens.spacingMd,
                SdkworkAgentsFlutterTokens.spacingLg,
              ),
              itemCount: agentsDiscoverGroups.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (BuildContext context, int index) {
                final AgentsDiscoverGroup group = agentsDiscoverGroups[index];
                return Card(
                  clipBehavior: Clip.antiAlias,
                  child: Column(
                    children: <Widget>[
                      for (final AgentsDiscoverEntry entry in group.entries)
                        _DiscoverEntryTile(
                          entry: entry,
                          title: translate(entry.titleKey),
                          onTap: () => onOpenEntry(entry),
                        ),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _DiscoverEntryTile extends StatelessWidget {
  const _DiscoverEntryTile({
    required this.entry,
    required this.title,
    required this.onTap,
  });

  final AgentsDiscoverEntry entry;
  final String title;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    return Semantics(
      button: true,
      label: title,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(SdkworkAgentsFlutterTokens.spacingMd),
          child: Row(
            children: <Widget>[
              Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: scheme.primaryContainer,
                  borderRadius: BorderRadius.circular(
                    SdkworkAgentsFlutterTokens.radiusMd,
                  ),
                ),
                child: Icon(entry.icon, size: 19, color: scheme.primary),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 15, color: scheme.onSurface),
                ),
              ),
              Icon(
                Icons.chevron_right,
                size: 20,
                color: scheme.onSurfaceVariant,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
