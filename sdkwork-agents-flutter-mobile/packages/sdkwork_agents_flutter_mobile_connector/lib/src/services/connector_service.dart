/// Connector discovery orchestration for the Agents Flutter mobile root.
///
/// Reads the MCP catalog: `mcp.listCategories`, `mcp.listCatalogEntries`, and
/// `mcp.getCatalogEntry`. Transport is injected through
/// [AgentsConnectorCatalogSource]; the composition root supplies the
/// mcp-app-SDK implementation (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md`
/// sections 5 and 8).
library;

import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';
import 'package:sdkwork_agents_flutter_mobile_core/sdkwork_agents_flutter_mobile_core.dart';
import 'package:sdkwork_mcp_app_sdk_generated_flutter/sdkwork_mcp_app_sdk_generated_flutter.dart';

import '../models/connector_models.dart';

/// Page size used by the discovery listing (`PAGINATION_SPEC.md`).
const int agentsConnectorDefaultPageSize = 24;

/// Category list page size; the reference list is bounded.
const int agentsConnectorCategoryPageSize = 100;

/// Supplies the MCP connector catalog. Implementations own their transport.
abstract class AgentsConnectorCatalogSource {
  Future<List<AgentsConnectorCategory>> listCategories();

  Future<AgentsConnectorPage> listCatalogEntries({
    int pageSize,
    String? cursor,
    String? query,
    String? categoryCode,
  });

  Future<AgentsConnectorDetail> retrieveEntry(String entryKey);
}

/// Injectable connector service used by the browse controller.
class AgentsConnectorService {
  const AgentsConnectorService({required this.source});

  final AgentsConnectorCatalogSource source;

  Future<List<AgentsConnectorCategory>> listCategories() =>
      source.listCategories();

  Future<AgentsConnectorPage> listCatalogEntries({
    int pageSize = agentsConnectorDefaultPageSize,
    String? cursor,
    String? query,
    String? categoryCode,
  }) {
    final trimmed = query?.trim() ?? '';
    return source.listCatalogEntries(
      pageSize: pageSize,
      cursor: cursor,
      query: trimmed.isEmpty ? null : trimmed,
      categoryCode:
          categoryCode == null || categoryCode.isEmpty ? null : categoryCode,
    );
  }

  Future<AgentsConnectorDetail> retrieveEntry(String entryKey) =>
      source.retrieveEntry(entryKey);
}

AgentsConnectorService createAgentsConnectorService(
  AgentsConnectorCatalogSource source,
) {
  return AgentsConnectorService(source: source);
}

/// Maps one `mcp.listCatalogEntries` record onto the card model.
AgentsConnectorCard? mapAgentsConnectorCard(Map<String, dynamic> record) {
  final id = sdkworkAgentsAsString(record['id']);
  final entryKey = sdkworkAgentsAsString(record['entry_key']) ??
      sdkworkAgentsAsString(record['entryKey']);
  final name = sdkworkAgentsAsString(record['name']);
  if (id == null || id.isEmpty || name == null || name.isEmpty) {
    return null;
  }
  if (entryKey == null || entryKey.isEmpty) {
    return null;
  }
  final servers = sdkworkAgentsAsMapList(record['servers']);
  final firstTransport = servers.isEmpty
      ? null
      : sdkworkAgentsAsString(servers.first['transport']);
  final summary = sdkworkAgentsAsString(record['summary']) ??
      sdkworkAgentsAsString(record['description']) ??
      '';
  return AgentsConnectorCard(
    id: id,
    entryKey: entryKey,
    name: name,
    summary: summary,
    tags: _readStrings(record['tags']),
    featured: record['featured'] == true,
    vendor: sdkworkAgentsAsString(record['vendor']),
    categoryCode: sdkworkAgentsAsString(record['category_code']) ??
        sdkworkAgentsAsString(record['categoryCode']),
    categoryName: sdkworkAgentsAsString(record['category_name']) ??
        sdkworkAgentsAsString(record['categoryName']),
    transport: firstTransport,
  );
}

/// Maps a `mcp.getCatalogEntry` resource onto the detail model.
AgentsConnectorDetail? mapAgentsConnectorDetail(Map<String, dynamic> record) {
  final card = mapAgentsConnectorCard(record);
  if (card == null) {
    return null;
  }
  final servers = <AgentsConnectorServer>[];
  for (final server in sdkworkAgentsAsMapList(record['servers'])) {
    final serverKey = sdkworkAgentsAsString(server['server_key']) ??
        sdkworkAgentsAsString(server['serverKey']);
    final serverName = sdkworkAgentsAsString(server['server_name']) ??
        sdkworkAgentsAsString(server['serverName']);
    final transport = sdkworkAgentsAsString(server['transport']);
    if (serverKey == null ||
        serverKey.isEmpty ||
        serverName == null ||
        serverName.isEmpty ||
        transport == null ||
        transport.isEmpty) {
      continue;
    }
    servers.add(
      AgentsConnectorServer(
        serverKey: serverKey,
        serverName: serverName,
        transport: transport,
        url: sdkworkAgentsAsString(server['url']),
      ),
    );
  }
  final prompts = record['prompts'];
  return AgentsConnectorDetail(
    card: card,
    description: sdkworkAgentsAsString(record['description']),
    homepage: sdkworkAgentsAsString(record['homepage']),
    servers: servers,
    promptCount: prompts is List ? prompts.length : 0,
  );
}

List<String> _readStrings(Object? value) {
  if (value is! List) {
    return const <String>[];
  }
  final result = <String>[];
  for (final entry in value) {
    final item = sdkworkAgentsAsString(entry);
    if (item != null && item.isNotEmpty) {
      result.add(item);
    }
  }
  return result;
}

/// Source backed by the generated mcp app SDK.
AgentsConnectorCatalogSource createAgentsMcpSource(SdkworkAppClient client) {
  return _AgentsMcpSource(client: client);
}

class _AgentsMcpSource implements AgentsConnectorCatalogSource {
  _AgentsMcpSource({required this.client});

  final SdkworkAppClient client;

  @override
  Future<List<AgentsConnectorCategory>> listCategories() async {
    final response = await client.mcp.categoriesList(
      null,
      agentsConnectorCategoryPageSize,
    );
    final categories = <AgentsConnectorCategory>[];
    for (final record in sdkworkAgentsAsMapList(
      sdkworkAgentsAsMap(response?.data)?['items'],
    )) {
      final code = sdkworkAgentsAsString(record['category_code']) ??
          sdkworkAgentsAsString(record['categoryCode']);
      if (code == null || code.isEmpty) {
        continue;
      }
      categories.add(
        AgentsConnectorCategory(
          code: code,
          name: sdkworkAgentsAsString(record['name']) ?? code,
        ),
      );
    }
    return categories;
  }

  @override
  Future<AgentsConnectorPage> listCatalogEntries({
    int pageSize = agentsConnectorDefaultPageSize,
    String? cursor,
    String? query,
    String? categoryCode,
  }) async {
    final response = await client.mcp.catalogEntriesList(
      null,
      pageSize,
      cursor,
      query,
      categoryCode,
    );
    final data = sdkworkAgentsAsMap(response?.data);
    final items = <AgentsConnectorCard>[];
    for (final record in sdkworkAgentsAsMapList(data?['items'])) {
      final mapped = mapAgentsConnectorCard(record);
      if (mapped != null) {
        items.add(mapped);
      }
    }
    final pageInfo = sdkworkAgentsAsMap(data?['pageInfo']);
    final nextCursor = sdkworkAgentsAsString(pageInfo?['nextCursor']);
    return AgentsConnectorPage(
      items: items,
      nextCursor: nextCursor == null || nextCursor.isEmpty ? null : nextCursor,
      hasMore: pageInfo?['hasMore'] == true,
    );
  }

  @override
  Future<AgentsConnectorDetail> retrieveEntry(String entryKey) async {
    final response = await client.mcp.catalogEntriesRetrieve(entryKey);
    final record = sdkworkAgentsResourceItem(response?.data) ??
        sdkworkAgentsAsMap(response?.data);
    final detail = record == null ? null : mapAgentsConnectorDetail(record);
    if (detail == null) {
      throw StateError(
          'Connector catalog entry did not return a usable record.');
    }
    return detail;
  }
}

/// Source used when the current composition root has no MCP transport.
AgentsConnectorCatalogSource createUnsupportedAgentsConnectorCatalogSource() {
  return const _UnsupportedAgentsConnectorCatalogSource();
}

class _UnsupportedAgentsConnectorCatalogSource
    implements AgentsConnectorCatalogSource {
  const _UnsupportedAgentsConnectorCatalogSource();

  @override
  Future<List<AgentsConnectorCategory>> listCategories() async {
    throw const SdkworkAgentsCapabilityUnavailableException('connector');
  }

  @override
  Future<AgentsConnectorPage> listCatalogEntries({
    int pageSize = agentsConnectorDefaultPageSize,
    String? cursor,
    String? query,
    String? categoryCode,
  }) async {
    throw const SdkworkAgentsCapabilityUnavailableException('connector');
  }

  @override
  Future<AgentsConnectorDetail> retrieveEntry(String entryKey) async {
    throw const SdkworkAgentsCapabilityUnavailableException('connector');
  }
}
