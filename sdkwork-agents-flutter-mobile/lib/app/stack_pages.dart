import 'package:flutter/material.dart';
import 'package:sdkwork_settings_flutter/sdkwork_settings_flutter.dart';
import 'package:sdkwork_agents_flutter_mobile_agents/sdkwork_agents_flutter_mobile_agents.dart';
import 'package:sdkwork_agents_flutter_mobile_assets/sdkwork_agents_flutter_mobile_assets.dart';
import 'package:sdkwork_agents_flutter_mobile_automation/sdkwork_agents_flutter_mobile_automation.dart';
import 'package:sdkwork_agents_flutter_mobile_canvas/sdkwork_agents_flutter_mobile_canvas.dart';
import 'package:sdkwork_agents_flutter_mobile_connector/sdkwork_agents_flutter_mobile_connector.dart';
import 'package:sdkwork_agents_flutter_mobile_conversation/sdkwork_agents_flutter_mobile_conversation.dart';
import 'package:sdkwork_agents_flutter_mobile_expert/sdkwork_agents_flutter_mobile_expert.dart';
import 'package:sdkwork_agents_flutter_mobile_knowledge/sdkwork_agents_flutter_mobile_knowledge.dart';
import 'package:sdkwork_agents_flutter_mobile_library/sdkwork_agents_flutter_mobile_library.dart';
import 'package:sdkwork_agents_flutter_mobile_membership/sdkwork_agents_flutter_mobile_membership.dart';
import 'package:sdkwork_agents_flutter_mobile_profile/sdkwork_agents_flutter_mobile_profile.dart';
import 'package:sdkwork_agents_flutter_mobile_projects/sdkwork_agents_flutter_mobile_projects.dart';
import 'package:sdkwork_agents_flutter_mobile_skill/sdkwork_agents_flutter_mobile_skill.dart';

import '../bootstrap/chat_entry.dart';
import '../bootstrap/profile_usage.dart';
import '../bootstrap/platform_settings.dart';
import '../bootstrap/runtime.dart';
import 'app_routes.dart';
import 'controller_host.dart';
import 'theme_controller.dart';

/// Pushed pages behind the profile hub and the secondary routes.
///
/// These live in the root for the same reason the tab hosts do: only the
/// composition root may know every capability
/// (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 5).
class AgentsProfilePage extends StatelessWidget {
  const AgentsProfilePage({required this.runtime, super.key});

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
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
        translate: controller.translate,
      ),
    );
  }
}

class AgentsSettingsPage extends StatefulWidget {
  const AgentsSettingsPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  State<AgentsSettingsPage> createState() => _AgentsSettingsPageState();
}

class _AgentsSettingsPageState extends State<AgentsSettingsPage> {
  late final SdkworkSettingsController _controller;

  @override
  void initState() {
    super.initState();
    // One platform controller per app: bootstrap already loaded the persisted
    // values, so the screen renders the platform state directly.
    _controller = agentsPlatformSettings();
    _controller.addListener(_syncTheme);
    WidgetsBinding.instance.addPostFrameCallback((_) => _syncTheme());
  }

  @override
  void dispose() {
    _controller.removeListener(_syncTheme);
    super.dispose();
  }

  /// Applies the platform `appearance.theme` value to the app theme root.
  void _syncTheme() {
    if (!mounted) return;
    final value = _controller.values[agentsPlatformSettingsThemeId];
    final theme = value is String ? value : 'system';
    AgentsThemeScope.of(
      context,
    ).setSettingsTheme(AgentsSettingsTheme.fromWire(theme));
  }

  Widget build(BuildContext context) {
    return SdkworkSettingsScreen(
      controller: _controller,
      strings: agentsPlatformSettingsStrings(widget.runtime.localeTag),
      platform: SdkworkSettingsPlatform.flutter,
      onBack: () => Navigator.of(context).pop(),
      onAction:
          (
            String settingId,
            SdkworkSettingDefinition setting,
            SdkworkSettingsSlotContext context,
          ) {
            if (settingId == 'advanced.reset') {
              _controller.reset();
            }
          },
    );
  }
}

class AgentsMembershipPage extends StatelessWidget {
  const AgentsMembershipPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsMembershipController>(
      create: () => AgentsMembershipController(
        source: runtime.services.membership,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsMembershipController controller) => controller.load(),
      build: (AgentsMembershipController controller) => AgentsMembershipScreen(
        state: controller.state,
        plans: controller.plans,
        onRefresh: controller.load,
        onRetry: controller.load,
        onCheckout: controller.checkout,
        onDismissCheckout: controller.dismissCheckout,
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
        translate: controller.translate,
      ),
    );
  }
}

class AgentsProjectsPage extends StatelessWidget {
  const AgentsProjectsPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsProjectsController>(
      create: () => AgentsProjectsController(
        service: runtime.services.projects,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsProjectsController controller) => controller.load(),
      build: (AgentsProjectsController controller) => AgentsProjectsScreen(
        state: controller.state,
        projects: controller.visibleProjects,
        onQueryChanged: controller.updateQuery,
        onRefresh: controller.load,
        translate: controller.translate,
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
      ),
    );
  }
}

class AgentsLibraryPage extends StatelessWidget {
  const AgentsLibraryPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsLibraryController>(
      create: () => AgentsLibraryController(
        service: runtime.services.library,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsLibraryController controller) => controller.load(),
      build: (AgentsLibraryController controller) => AgentsLibraryScreen(
        state: controller.state,
        files: controller.visibleFiles,
        onQueryChanged: controller.updateQuery,
        onRefresh: controller.load,
        translate: controller.translate,
        onOpen: (AgentsLibraryFile file) =>
            _reportResolvedUrl(context, controller, file),
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
      ),
    );
  }

  /// The runtime ships no URL launcher, so a resolved entry is surfaced to the
  /// user instead of being opened silently.
  Future<void> _reportResolvedUrl(
    BuildContext context,
    AgentsLibraryController controller,
    AgentsLibraryFile file,
  ) async {
    final url = await controller.resolveOpenUrl(file.id);
    if (!context.mounted) {
      return;
    }
    final messenger = ScaffoldMessenger.of(context);
    messenger.hideCurrentSnackBar();
    messenger.showSnackBar(
      SnackBar(
        content: Text(
          url ?? controller.translate('agents.library.openFailed'),
          maxLines: 3,
        ),
      ),
    );
  }
}

class AgentsAutomationPage extends StatelessWidget {
  const AgentsAutomationPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsAutomationController>(
      create: () => AgentsAutomationController(
        service: runtime.services.automation,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsAutomationController controller) => controller.load(),
      build: (AgentsAutomationController controller) => AgentsAutomationScreen(
        state: controller.state,
        tasks: controller.visibleTasks,
        onQueryChanged: controller.updateQuery,
        onRefresh: () => controller.load(force: true),
        statusLabel: controller.statusLabel,
        translate: controller.translate,
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
      ),
    );
  }
}

class AgentsAssetDetailPage extends StatelessWidget {
  const AgentsAssetDetailPage({required this.runtime, this.item, super.key});

  final AgentsMobileRuntime runtime;
  final AgentsAssetItem? item;

  @override
  Widget build(BuildContext context) {
    return AgentsAssetDetailScreen(
      item: item,
      translate: createAgentsAssetsTranslator(runtime.localeTag),
      onBack: () => Navigator.of(context).pop(),
    );
  }
}

class AgentsEditorPage extends StatelessWidget {
  const AgentsEditorPage({required this.runtime, this.initialItem, super.key});

  final AgentsMobileRuntime runtime;
  final AgentsCatalogItem? initialItem;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsEditorController>(
      create: () => AgentsEditorController(
        service: runtime.services.catalog,
        initialItem: initialItem,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsEditorController controller) => controller.load(),
      build: (AgentsEditorController controller) => AgentsEditorScreen(
        state: controller.state,
        onNameChanged: controller.updateName,
        onDescriptionChanged: controller.updateDescription,
        onSave: controller.save,
        onRetry: controller.load,
        translate: controller.translate,
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
      ),
    );
  }
}

class AgentsCanvasPage extends StatelessWidget {
  const AgentsCanvasPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsCanvasController>(
      create: () => AgentsCanvasController(
        source: runtime.services.canvas,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsCanvasController controller) => controller.load(),
      build: (AgentsCanvasController controller) => AgentsCanvasScreen(
        state: controller.state,
        connectionsLabel: controller.connectionsLabel,
        onRefresh: controller.load,
        onRetry: controller.load,
        translate: controller.translate,
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
      ),
    );
  }
}

class AgentsConversationHistoryPage extends StatelessWidget {
  const AgentsConversationHistoryPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsConversationController>(
      create: () => AgentsConversationController(
        service: runtime.services.conversation,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsConversationController controller) =>
          controller.loadSessions(),
      build: (AgentsConversationController controller) =>
          AgentsConversationHistoryScreen(
            state: controller.state,
            onSelect: (AgentsConversationSession session) async {
              await controller.openSession(session);
              if (context.mounted) {
                Navigator.of(context).pop();
              }
            },
            onRename: controller.renameSession,
            onDelete: controller.deleteSession,
            translate: controller.translate,
            onClose: () => Navigator.of(context).pop(),
          ),
    );
  }
}

/// 知识库 discovery page (`app.agents.knowledge.browse`).
class AgentsKnowledgePage extends StatelessWidget {
  const AgentsKnowledgePage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsKnowledgeController>(
      create: () => AgentsKnowledgeController(
        service: runtime.services.knowledge,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsKnowledgeController controller) => controller.load(),
      build: (AgentsKnowledgeController controller) => AgentsKnowledgeScreen(
        state: controller.state,
        items: controller.visibleItems,
        translate: controller.translate,
        onQueryChanged: controller.updateQuery,
        onRefresh: controller.load,
        onLoadMore: controller.loadMore,
        onToggleSubscription: controller.toggleSubscription,
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
      ),
    );
  }
}

/// 专家 discovery page (`app.agents.expert.browse`).
///
/// 开始对话 records the expert's existing agent id and returns to the shell,
/// which switches to the 对话 tab with that agent bound.
class AgentsExpertPage extends StatelessWidget {
  const AgentsExpertPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsExpertController>(
      create: () => AgentsExpertController(
        service: runtime.services.expert,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsExpertController controller) => controller.loadInitial(),
      build: (AgentsExpertController controller) => AgentsExpertScreen(
        state: controller.state,
        translate: controller.translate,
        labelFor: controller.labelFor,
        descriptionFor: controller.descriptionFor,
        divisionLabelFor: controller.divisionLabelFor,
        onQueryChanged: controller.updateQuery,
        onDivisionSelected: controller.selectDivision,
        onRefresh: controller.load,
        onLoadMore: controller.loadMore,
        loadDetail: controller.loadDetail,
        onStartChat: (AgentsExpertCard card) {
          runtime.chatEntry.startChat(
            AgentsChatTarget(
              agentId: card.agentId,
              title: controller.labelFor(card),
            ),
          );
          Navigator.of(context).pop();
        },
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
      ),
    );
  }
}

/// 技能 discovery page (`app.agents.skill.browse`). Read-only.
class AgentsSkillPage extends StatelessWidget {
  const AgentsSkillPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsSkillController>(
      create: () => AgentsSkillController(
        service: runtime.services.skill,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsSkillController controller) => controller.loadInitial(),
      build: (AgentsSkillController controller) => AgentsSkillScreen(
        state: controller.state,
        translate: controller.translate,
        onQueryChanged: controller.updateQuery,
        onCategorySelected: controller.selectCategory,
        onRefresh: controller.load,
        onLoadMore: controller.loadMore,
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
      ),
    );
  }
}

/// 连接器 discovery page (`app.agents.connector.browse`). Read-only.
class AgentsConnectorPage extends StatelessWidget {
  const AgentsConnectorPage({required this.runtime, super.key});

  final AgentsMobileRuntime runtime;

  @override
  Widget build(BuildContext context) {
    return AgentsControllerHost<AgentsConnectorController>(
      create: () => AgentsConnectorController(
        service: runtime.services.connector,
        localeTag: runtime.localeTag,
      ),
      load: (AgentsConnectorController controller) => controller.loadInitial(),
      build: (AgentsConnectorController controller) => AgentsConnectorScreen(
        state: controller.state,
        translate: controller.translate,
        onQueryChanged: controller.updateQuery,
        onCategorySelected: controller.selectCategory,
        onRefresh: controller.load,
        onLoadMore: controller.loadMore,
        loadDetail: controller.loadDetail,
        onNavigateBack: () => Navigator.of(context).pop(),
        backTooltip: agentsBackTooltip(runtime),
      ),
    );
  }
}
