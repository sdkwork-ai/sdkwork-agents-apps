/// Discovery capability SDK clients for the Agents Flutter mobile root.
///
/// The 发现 hub composes four capability transports. Experts are read through the
/// Agents app SDK (`ai.experts.*`) that [AgentsAppSdkClients] already owns; the
/// other three are owned by their capability backends and ship their own
/// generated Flutter app SDKs:
///
/// * knowledge -> `sdkwork-knowledgebase-app-sdk`
/// * skills    -> `sdkwork-skills-app-sdk`
/// * connector -> `sdkwork-mcp-app-sdk`
///
/// Every generated app SDK appends `/app/v3/api` itself, so all four clients are
/// built from the same transport origin that the Agents app API base URL denotes
/// (`APP_SDK_INTEGRATION_SPEC.md`). Construction stays here and never inside a
/// capability package (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 5).
library;

import 'package:knowledgebase_app_sdk/knowledgebase_app_sdk.dart'
    as knowledgebase_sdk;
import 'package:sdkwork_mcp_app_sdk_generated_flutter/sdkwork_mcp_app_sdk_generated_flutter.dart'
    as mcp_sdk;
import 'package:skills_app_sdk/skills_app_sdk.dart' as skills_sdk;

import 'agents_app_sdk_clients.dart';

class DiscoverAppSdkClients {
  const DiscoverAppSdkClients({
    required this.transportBaseUrl,
    required this.knowledgebase,
    required this.skills,
    required this.mcp,
  });

  /// Transport origin shared by every discovery client (no `/app/v3/api`).
  final String transportBaseUrl;

  final knowledgebase_sdk.SdkworkAppClient knowledgebase;
  final skills_sdk.SdkworkAppClient skills;
  final mcp_sdk.SdkworkAppClient mcp;
}

/// Builds the three discovery capability clients from one configured base URL.
///
/// [appApiBaseUrl] is the same value the Agents app SDK is configured with (an
/// absolute HTTP(S) URL ending in `/app/v3/api`); the transport origin is derived
/// from it exactly like [createAgentsAppSdkClients] does.
DiscoverAppSdkClients createDiscoverAppSdkClients({
  required String appApiBaseUrl,
  String? authToken,
  String? accessToken,
}) {
  final transportBaseUrl = resolveAgentsTransportBaseUrl(appApiBaseUrl);
  return DiscoverAppSdkClients(
    transportBaseUrl: transportBaseUrl,
    knowledgebase: knowledgebase_sdk.SdkworkAppClient.withBaseUrl(
      baseUrl: transportBaseUrl,
      authToken: authToken,
      accessToken: accessToken,
    ),
    skills: skills_sdk.SdkworkAppClient.withBaseUrl(
      baseUrl: transportBaseUrl,
      authToken: authToken,
      accessToken: accessToken,
    ),
    mcp: mcp_sdk.SdkworkAppClient.withBaseUrl(
      baseUrl: transportBaseUrl,
      authToken: authToken,
      accessToken: accessToken,
    ),
  );
}
