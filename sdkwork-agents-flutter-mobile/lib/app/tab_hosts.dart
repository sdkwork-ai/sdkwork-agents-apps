import 'package:flutter/material.dart';
import 'package:sdkwork_agents_flutter_mobile_agents/sdkwork_agents_flutter_mobile_agents.dart';
import 'package:sdkwork_agents_flutter_mobile_assets/sdkwork_agents_flutter_mobile_assets.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';
import 'package:sdkwork_agents_flutter_mobile_conversation/sdkwork_agents_flutter_mobile_conversation.dart';
import 'package:sdkwork_agents_flutter_mobile_creative/sdkwork_agents_flutter_mobile_creative.dart';
import 'package:sdkwork_agents_flutter_mobile_inspiration/sdkwork_agents_flutter_mobile_inspiration.dart';
import 'package:sdkwork_agents_flutter_mobile_profile/sdkwork_agents_flutter_mobile_profile.dart';
import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

import '../bootstrap/profile_usage.dart';
import '../bootstrap/runtime.dart';
import 'app_routes.dart';
import 'controller_host.dart';
import 'discover_hub.dart';

/// Screen hosts for the five bottom tabs and the two secondary surfaces that
/// moved out of the bar.
///
/// Hosts live in the root because the root is the only layer allowed to know
/// every capability at once (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md`
/// section 5). Each host owns one controller and passes the accessible profile
/// action every tab is required to expose.
///
/// The bottom bar is 对话 / Agent / 生成 / 发现 / 我的
/// (`specs/client-page-parity.spec.json` `navigation.mobileBottomTabs`). 灵感 is
/// reached from the 发现 hub and 资产 from 我的; both are pushed stack screens.
class AgentsConversationTab extends StatelessWidget {
  const AgentsConversationTab({
    required this.runtime,
    required this.onOpenProfile,
    super.key,
  });

  final AgentsMobileRuntime runtime;

  /// Switches the shell to the 我的 tab; `null` pushes the profile route.
  final VoidCallback onOpenProfile;

  @override
  Widget build(BuildContext context) {
    final target = runtime.chatEntry.target;
    return AgentsControllerHost<AgentsConversationController>(
      // A new expert target rebuilds the transcript against that agent.
      key: ValueKey<String>(target?.agentId ?? '__assistant__'),
      create: () => AgentsConversationController(
        service: runtime.services.conversation,
        agentId: target?.agentId,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsConversationController controller) =>
          controller.loadSessions(),
      build: (AgentsConversationController controller) =>
          AgentsConversationChatScreen(
            state: controller.state,
            onSend: controller.sendTurn,
            onNewSession: controller.startNewSession,
            onOpenHistory: () => openAgentsStackRoute(
              context,
              agentsConversationHistoryRouteName,
            ),
            translate: controller.translate,
            profileAction: buildAgentsProfileAction(
              context,
              runtime,
              onOpenProfile: onOpenProfile,
            ),
          ),
    );
  }
}

/// Agent catalog tab with its own/market scope switch.
class AgentsCatalogTab extends StatelessWidget {
  const AgentsCatalogTab({
    required this.runtime,
    required this.onOpenProfile,
    super.key,
  });

  final AgentsMobileRuntime runtime;
  final VoidCallback onOpenProfile;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsCatalogController>(
      create: () => AgentsCatalogController(
        service: runtime.services.catalog,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsCatalogController controller) => controller.load(),
      build: (AgentsCatalogController controller) => AgentsCatalogScreen(
        state: controller.state,
        onScopeChanged: (AgentsCatalogScope scope) =>
            controller.load(scope: scope),
        onQueryChanged: controller.updateQuery,
        onRefresh: () => controller.load(),
        onLoadMore: controller.loadMore,
        translate: controller.translate,
        profileAction: buildAgentsProfileAction(
          context,
          runtime,
          onOpenProfile: onOpenProfile,
        ),
        onOpenAgent: (AgentsCatalogItem item) => openAgentsStackRoute(
          context,
          agentsCatalogEditorRouteName,
          arguments: item,
        ),
      ),
    );
  }
}

/// Creative studio tab: prompt form, sessions, results.
class AgentsCreativeTab extends StatelessWidget {
  const AgentsCreativeTab({
    required this.runtime,
    required this.onOpenProfile,
    super.key,
  });

  final AgentsMobileRuntime runtime;
  final VoidCallback onOpenProfile;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsCreativeController>(
      create: () => AgentsCreativeController(
        source: runtime.services.creative,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsCreativeController controller) => controller.loadSessions(),
      build: (AgentsCreativeController controller) => AgentsCreativeScreen(
        state: controller.state,
        sessions: controller.state.sessions,
        onPromptChanged: controller.updatePrompt,
        onModalityChanged: controller.selectModality,
        onAspectChanged: controller.selectAspectRatio,
        onSubmit: controller.submit,
        onSelectSession: controller.selectSession,
        onRetry: controller.retry,
        translate: controller.translate,
        profileAction: buildAgentsProfileAction(
          context,
          runtime,
          onOpenProfile: onOpenProfile,
        ),
        canvasAction: buildAgentsCanvasAction(context, runtime),
      ),
    );
  }
}

/// 发现 tab root: the WeChat-style hub of discovery entries.
///
/// The hub owns navigation only; every row pushes the owning capability's stack
/// route (`app.agents.discover.index`, `specs/discovery-capabilities.spec.json`).
class AgentsDiscoverTab extends StatelessWidget {
  const AgentsDiscoverTab({
    required this.runtime,
    required this.onOpenProfile,
    super.key,
  });

  final AgentsMobileRuntime runtime;
  final VoidCallback onOpenProfile;

  @override
  Widget build(BuildContext context) {
    return AgentsDiscoverHubScreen(
      translate: createSdkworkAgentsShellTranslator(runtime.localeTag),
      onOpenEntry: (AgentsDiscoverEntry entry) =>
          openAgentsStackRoute(context, entry.routeName),
      profileAction: buildAgentsProfileAction(
        context,
        runtime,
        onOpenProfile: onOpenProfile,
      ),
    );
  }
}

/// 我的 tab root: the account hub that also owns the assets library entry.
class AgentsProfileTab extends StatelessWidget {
  const AgentsProfileTab({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsProfileController>(
      create: () => AgentsProfileController(
        source: runtime.services.profileIdentity,
        loadUsage: () =>
            loadAgentsProfileUsage(runtime.sdkClients.agentsApp.agents),
        localeTag: runtime.localeTag,
      ),
      load: (AgentsProfileController controller) => controller.load(),
      build: (AgentsProfileController controller) => AgentsProfileScreen(
        state: controller.state,
        onOpenLink: (AgentsProfileLink link) =>
            openAgentsStackRoute(context, link.routeName),
        onRetry: controller.load,
        translate: controller.translate,
      ),
    );
  }
}

/// 灵感 as a pushed screen, reached from the 发现 hub.
class AgentsInspirationPage extends StatelessWidget {
  const AgentsInspirationPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsInspirationController>(
      create: () => AgentsInspirationController(
        source: runtime.services.inspiration,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsInspirationController controller) => controller.load(),
      build: (AgentsInspirationController controller) =>
          AgentsInspirationScreen(
            state: controller.state,
            items: controller.state.items,
            onChannelChanged: controller.selectChannel,
            onRefresh: controller.load,
            onRetry: controller.load,
            translate: controller.translate,
            onNavigateBack: () => Navigator.of(context).pop(),
            backTooltip: agentsBackTooltip(runtime),
          ),
    );
  }
}

/// 资产 as a pushed screen, reached from 我的.
class AgentsAssetsPage extends StatelessWidget {
  const AgentsAssetsPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsAssetsController>(
      create: () => AgentsAssetsController(
        source: runtime.services.assets,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsAssetsController controller) => controller.load(),
      build: (AgentsAssetsController controller) => AgentsAssetsScreen(
        state: controller.state,
        groups: controller.groups,
        groupLabel: controller.groupLabel,
        onKindChanged: controller.selectKind,
        onRefresh: controller.load,
        onRetry: controller.load,
        translate: controller.translate,
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
      ),
    );
  }
}
