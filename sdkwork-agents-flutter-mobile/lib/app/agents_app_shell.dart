import 'package:flutter/material.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';
import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

import '../bootstrap/runtime.dart';
import 'tab_hosts.dart';

/// Bottom-navigation shell for the Agents Flutter mobile root.
///
/// Owns the selected tab and mounts the five capability hosts in the contract
/// order: 对话, Agent, 生成, 发现, 我的
/// (`specs/client-page-parity.spec.json` `navigation.mobileBottomTabs`). The tab
/// set comes from the shell package (`agentsMobileTabs`) and was proven against
/// the route contributions during bootstrap, so the bar can never disagree with
/// the route registry.
class AgentsAppShell extends StatefulWidget {
  const AgentsAppShell({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  State<AgentsAppShell> createState() => _AgentsAppShellState();
}

class _AgentsAppShellState extends State<AgentsAppShell> {
  var _tabIndex = 0;

  @override
  void initState() {
    super.initState();
    widget.runtime.chatEntry.addListener(_handleChatEntry);
  }

  @override
  void dispose() {
    widget.runtime.chatEntry.removeListener(_handleChatEntry);
    super.dispose();
  }

  /// Switches to 对话 when 发现 hands a conversation target off.
  void _handleChatEntry() {
    if (!mounted) {
      return;
    }
    if (widget.runtime.chatEntry.target == null) {
      return;
    }
    _selectTabId(agentsConversationChatRouteId);
  }

  /// The profile action every tab exposes opens the 我的 tab.
  void _openProfileTab() {
    _selectTabId(agentsProfileIndexRouteId);
  }

  void _selectTabId(String routeId) {
    final index = resolveAgentsMobileTabIndex(
      routeId,
      tabs: widget.runtime.tabs,
    );
    if (index < 0 || index == _tabIndex) {
      return;
    }
    setState(() => _tabIndex = index);
  }

  @override
  Widget build(BuildContext context) {
    final runtime = widget.runtime;
    final translate = createSdkworkAgentsShellTranslator(runtime.localeTag);
    return SdkworkAgentsAppShellFrame(
      tabs: runtime.tabs,
      currentIndex: _tabIndex,
      onSelectTab: (int index) => setState(() => _tabIndex = index),
      translate: translate,
      destinations: <Widget>[
        AgentsConversationTab(runtime: runtime, onOpenProfile: _openProfileTab),
        AgentsCatalogTab(runtime: runtime, onOpenProfile: _openProfileTab),
        AgentsCreativeTab(runtime: runtime, onOpenProfile: _openProfileTab),
        AgentsDiscoverTab(runtime: runtime, onOpenProfile: _openProfileTab),
        AgentsProfileTab(runtime: runtime),
      ],
    );
  }
}
