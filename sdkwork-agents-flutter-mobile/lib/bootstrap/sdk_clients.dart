import 'package:sdkwork_agents_flutter_mobile_core/sdkwork_agents_flutter_mobile_core.dart';

import '../auth_session.dart';

/// Every generated app SDK client the Flutter mobile root owns.
///
/// The Agents app SDK backs the Agents-owned capabilities; the discovery
/// clients back 知识库 / 技能 / 连接器 (expert reads the Agents app SDK). Only this
/// bootstrap layer constructs them (`APP_SDK_INTEGRATION_SPEC.md`).
class SdkClients {
  const SdkClients({required this.agentsApp, required this.discover});

  final AgentsAppSdkClients agentsApp;
  final DiscoverAppSdkClients discover;
}

const String _configuredAppApiBaseUrl = String.fromEnvironment(
  'SDKWORK_AGENTS_APP_API_BASE_URL',
  defaultValue: 'http://127.0.0.1:8095/app/v3/api',
);

const String sdkworkAgentsEnvironment = String.fromEnvironment(
  'SDKWORK_ENVIRONMENT',
  defaultValue: 'development',
);

const String sdkworkAgentsDeploymentProfile = String.fromEnvironment(
  'SDKWORK_DEPLOYMENT_PROFILE',
  defaultValue: 'standalone',
);

const String sdkworkAgentsProfileId = String.fromEnvironment(
  'SDKWORK_PROFILE_ID',
  defaultValue: 'standalone.development',
);

const String sdkworkAgentsRuntimeTarget = String.fromEnvironment(
  'SDKWORK_RUNTIME_TARGET',
  defaultValue: 'flutter-android',
);

SdkClients createSdkClients({
  String? appApiBaseUrl,
  String? authToken,
  String? accessToken,
}) {
  final baseUrl = appApiBaseUrl ?? _configuredAppApiBaseUrl;
  // Fall back to the root session so a token installed after launch is picked
  // up on the next bootstrap without every caller threading it through.
  final resolvedAccessToken = accessToken ?? AgentsAuthSession.accessToken;
  return SdkClients(
    agentsApp: createAgentsAppSdkClients(
      appApiBaseUrl: baseUrl,
      authToken: authToken,
      accessToken: resolvedAccessToken,
    ),
    discover: createDiscoverAppSdkClients(
      appApiBaseUrl: baseUrl,
      authToken: authToken,
      accessToken: resolvedAccessToken,
    ),
  );
}
