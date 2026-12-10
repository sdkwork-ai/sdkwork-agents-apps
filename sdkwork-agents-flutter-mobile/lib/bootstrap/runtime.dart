import 'package:flutter/material.dart' show ThemeMode;
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';
import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

import 'host_adapters.dart';
import 'chat_entry.dart';
import 'iam_runtime.dart';
import 'platform_settings.dart';
import 'routes.dart';
import 'sdk_clients.dart';
import 'services.dart';
import 'settings_store.dart';

class AgentsMobileRuntime {
  const AgentsMobileRuntime({
    required this.sdkClients,
    required this.services,
    required this.routes,
    required this.adapters,
    required this.chatEntry,
    required this.localeTag,
    required this.tabs,
    this.themeMode = ThemeMode.system,
  });

  final SdkClients sdkClients;
  final AgentsMobileServices services;
  final AgentsMobileRoutes routes;
  final AgentsHostAdapters adapters;

  /// Conversation hand-off recorded by the 发现 expert surface and consumed by
  /// the 对话 tab host.
  final AgentsChatEntryController chatEntry;

  /// Persisted appearance choice, resolved before the first frame so a saved
  /// dark or light preference never flashes the other theme.
  final ThemeMode themeMode;

  /// Canonical locale tag (`zh-CN` / `en-US`) every capability is configured
  /// with. Feature packages never resolve the platform locale themselves
  /// (`I18N_SPEC.md` section 7).
  final String localeTag;

  final List<AgentsMobileTabDescriptor> tabs;
}

Future<AgentsMobileRuntime> bootstrap({String? localeTag}) async {
  createIamRuntime();
  final adapters = registerHostAdapters();
  final sdkClients = createSdkClients();
  final settingsStore = createSharedPreferencesAgentsSettingsStore();
  // The platform settings center owns the persisted appearance and language
  // values; the composition root only applies them
  // (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3).
  final platformSettings = await loadAgentsPlatformSettings();
  final resolvedLocaleTag = resolveSdkworkAgentsLocaleTag(
    localeTag ?? agentsPlatformLocaleTag(adapters.localeTag, platformSettings),
  );
  final services = createAgentsMobileServices(
    sdkClients,
    localeTag: resolvedLocaleTag,
    settingsStore: settingsStore,
  );
  final routes = createRoutes();
  return AgentsMobileRuntime(
    sdkClients: sdkClients,
    services: services,
    routes: routes,
    adapters: adapters,
    chatEntry: AgentsChatEntryController(),
    localeTag: resolvedLocaleTag,
    tabs: routes.tabs,
    themeMode: agentsPlatformThemeMode(platformSettings),
  );
}
