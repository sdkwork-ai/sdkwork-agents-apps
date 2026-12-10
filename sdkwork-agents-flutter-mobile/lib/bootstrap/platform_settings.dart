/// Platform settings composition for the Agents Flutter mobile root.
///
/// `sdkwork_settings_flutter` owns the catalog, layered values, validation,
/// storage keys, and the settings screen. This bootstrap module only builds the
/// platform controller over `shared_preferences` and exposes the two values the
/// shell applies at launch (theme mode and locale tag)
/// (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3).
library;

import 'package:flutter/material.dart' show ThemeMode;
import 'package:sdkwork_settings_flutter/sdkwork_settings_flutter.dart';

/// Stable application id used in the platform settings storage key.
const String agentsPlatformSettingsAppId = 'sdkwork-agents';

/// Platform setting ids the shell applies.
const String agentsPlatformSettingsThemeId = 'appearance.theme';
const String agentsPlatformSettingsLocaleId = 'language.locale';

SdkworkSettingsController? _controller;

/// Builds the platform catalog: platform defaults, unmodified.
SdkworkSettingsCatalog buildAgentsPlatformSettingsCatalog() {
  return SdkworkSettingsCatalog.defaults();
}

/// Returns the process-wide platform settings controller.
///
/// One controller per app keeps the persisted values and the rendered settings
/// screen on the same source; the shell never keeps a second store.
SdkworkSettingsController agentsPlatformSettings() {
  return _controller ??= SdkworkSettingsController(
    catalog: buildAgentsPlatformSettingsCatalog(),
    store: const SdkworkSharedPreferencesSettingsStore(),
    query: const SdkworkSettingsQuery(
      appId: agentsPlatformSettingsAppId,
      scope: SdkworkSettingsScope.user,
    ),
  );
}

/// Loads persisted platform settings; a storage failure keeps the defaults.
Future<SdkworkSettingsController> loadAgentsPlatformSettings() async {
  final controller = agentsPlatformSettings();
  try {
    await controller.load();
  } catch (_) {
    // Defaults stay in effect; the settings screen surfaces load errors.
  }
  return controller;
}

/// Localized copy for the platform settings screen.
SdkworkSettingsStrings agentsPlatformSettingsStrings(String localeTag) {
  return localeTag.toLowerCase().startsWith('en')
      ? const SdkworkSettingsStrings()
      : SdkworkSettingsStrings.chinese;
}

String _readString(SdkworkSettingsController controller, String settingId) {
  final value = controller.values[settingId];
  return value is String ? value.trim() : '';
}

/// Resolves the persisted color mode to a Flutter [ThemeMode].
ThemeMode agentsPlatformThemeMode([SdkworkSettingsController? controller]) {
  final mode = _readString(
    controller ?? agentsPlatformSettings(),
    agentsPlatformSettingsThemeId,
  );
  return switch (mode) {
    'light' => ThemeMode.light,
    'dark' => ThemeMode.dark,
    _ => ThemeMode.system,
  };
}

/// Resolves the persisted locale, or `fallback` when unset.
String agentsPlatformLocaleTag(
  String fallback, [
  SdkworkSettingsController? controller,
]) {
  final locale = _readString(
    controller ?? agentsPlatformSettings(),
    agentsPlatformSettingsLocaleId,
  );
  return locale.isEmpty ? fallback : locale;
}
