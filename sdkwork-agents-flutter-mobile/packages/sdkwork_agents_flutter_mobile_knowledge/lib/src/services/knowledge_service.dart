/// Knowledge discovery orchestration for the Agents Flutter mobile root.
///
/// The 知识库 capability is owned by `sdkwork-knowledgebase`
/// (`knowledge.market.listings.list` / `knowledge.market.subscriptions.*`). The
/// transport is injected through [AgentsKnowledgeCatalogSource] so this package
/// never builds an SDK client itself; the composition root wires the
/// knowledgebase-backed source (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md`
/// sections 5 and 8, `APP_SDK_INTEGRATION_SPEC.md`).
library;

import 'package:knowledgebase_app_sdk/knowledgebase_app_sdk.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';
import 'package:sdkwork_agents_flutter_mobile_core/sdkwork_agents_flutter_mobile_core.dart';

import '../models/knowledge_models.dart';

/// Page size used by the discovery listing (`PAGINATION_SPEC.md`).
const int agentsKnowledgeDefaultPageSize = 24;

/// Supplies knowledge market listings. Implementations own their transport.
abstract class AgentsKnowledgeCatalogSource {
  Future<AgentsKnowledgeCatalogPage> listListings({
    int pageSize,
    String? cursor,
  });

  Future<void> setSubscribed(String listingId, {required bool subscribed});
}

/// Injectable knowledge service used by the browse controller.
class AgentsKnowledgeService {
  const AgentsKnowledgeService({required this.source});

  final AgentsKnowledgeCatalogSource source;

  /// One page of listings.
  ///
  /// `knowledge.market.listings.list` exposes no text search, so the search
  /// field filters the loaded page in the controller
  /// ([filterAgentsKnowledgeItems]) exactly like the H5 root does.
  Future<AgentsKnowledgeCatalogPage> list({
    String? cursor,
    int pageSize = agentsKnowledgeDefaultPageSize,
  }) async {
    return source.listListings(pageSize: pageSize, cursor: cursor);
  }

  Future<void> setSubscribed(String listingId, {required bool subscribed}) {
    return source.setSubscribed(listingId, subscribed: subscribed);
  }
}

AgentsKnowledgeService createAgentsKnowledgeService(
  AgentsKnowledgeCatalogSource source,
) {
  return AgentsKnowledgeService(source: source);
}

/// Case-insensitive match over the fields the surface renders.
List<AgentsKnowledgeCatalogItem> filterAgentsKnowledgeItems(
  List<AgentsKnowledgeCatalogItem> items,
  String query,
) {
  final needle = query.trim().toLowerCase();
  if (needle.isEmpty) {
    return List<AgentsKnowledgeCatalogItem>.unmodifiable(items);
  }
  return items.where((AgentsKnowledgeCatalogItem item) {
    final haystack = <String>[
      item.title,
      item.description,
      item.author ?? '',
      ...item.tags,
    ].join(' ').toLowerCase();
    return haystack.contains(needle);
  }).toList(growable: false);
}

/// Maps one `knowledge.market.listings.list` record onto the view model.
///
/// Returns `null` when the record carries no identity, so a malformed row is
/// skipped instead of rendering an unusable card.
AgentsKnowledgeCatalogItem? mapAgentsKnowledgeCatalogItem(
  Map<String, dynamic> record,
) {
  final id = sdkworkAgentsAsString(record['id']);
  final title = sdkworkAgentsAsString(record['title']);
  if (id == null || id.isEmpty || title == null || title.isEmpty) {
    return null;
  }
  final tags = <String>[];
  final rawTags = record['tags'];
  if (rawTags is List) {
    for (final entry in rawTags) {
      final value = sdkworkAgentsAsString(entry);
      if (value != null && value.isNotEmpty) {
        tags.add(value);
      }
    }
  }
  return AgentsKnowledgeCatalogItem(
    id: id,
    title: title,
    description: sdkworkAgentsAsString(record['description']) ?? '',
    author: sdkworkAgentsAsString(record['author']),
    tags: tags,
    subscriberCount: _readCount(record['subscribersCount']),
    documentCount: _readCount(record['documentsCount']),
    subscribed: record['isSubscribed'] == true,
  );
}

int? _readCount(Object? value) {
  if (value is int) {
    return value < 0 ? 0 : value;
  }
  final parsed = value is String ? int.tryParse(value) : null;
  if (parsed == null) {
    return null;
  }
  return parsed < 0 ? 0 : parsed;
}

/// Source backed by the generated knowledgebase app SDK.
///
/// `createAgentsKnowledgeService(createAgentsKnowledgebaseSource(client))` runs
/// once at the composition root.
AgentsKnowledgeCatalogSource createAgentsKnowledgebaseSource(
  SdkworkAppClient client,
) {
  return _AgentsKnowledgebaseSource(client: client);
}

class _AgentsKnowledgebaseSource implements AgentsKnowledgeCatalogSource {
  _AgentsKnowledgebaseSource({required this.client});

  final SdkworkAppClient client;

  @override
  Future<AgentsKnowledgeCatalogPage> listListings({
    int pageSize = agentsKnowledgeDefaultPageSize,
    String? cursor,
  }) async {
    final response =
        await client.knowledge.marketListingsList(cursor, pageSize);
    final data = sdkworkAgentsAsMap(response?.data);
    final records = sdkworkAgentsAsMapList(data?['items']);
    final items = <AgentsKnowledgeCatalogItem>[];
    for (final record in records) {
      final mapped = mapAgentsKnowledgeCatalogItem(record);
      if (mapped != null) {
        items.add(mapped);
      }
    }
    final pageInfo = sdkworkAgentsAsMap(data?['pageInfo']);
    final nextCursor = sdkworkAgentsAsString(pageInfo?['nextCursor']);
    return AgentsKnowledgeCatalogPage(
      items: items,
      nextCursor: nextCursor == null || nextCursor.isEmpty ? null : nextCursor,
      hasMore: pageInfo?['hasMore'] == true,
    );
  }

  @override
  Future<void> setSubscribed(String listingId,
      {required bool subscribed}) async {
    if (subscribed) {
      await client.knowledge.marketSubscriptionsCreate(
        KnowledgeMarketSubscriptionRequest(listingId: listingId),
      );
      return;
    }
    await client.knowledge.marketSubscriptionsDelete(listingId);
  }
}

/// Source used when the current composition root has no knowledgebase transport.
///
/// The controller maps [SdkworkAgentsCapabilityUnavailableException] onto the
/// explicit localized unavailable state; no placeholder catalog is rendered.
AgentsKnowledgeCatalogSource createUnsupportedAgentsKnowledgeCatalogSource() {
  return const _UnsupportedAgentsKnowledgeCatalogSource();
}

class _UnsupportedAgentsKnowledgeCatalogSource
    implements AgentsKnowledgeCatalogSource {
  const _UnsupportedAgentsKnowledgeCatalogSource();

  @override
  Future<AgentsKnowledgeCatalogPage> listListings({
    int pageSize = agentsKnowledgeDefaultPageSize,
    String? cursor,
  }) {
    throw const SdkworkAgentsCapabilityUnavailableException('knowledge');
  }

  @override
  Future<void> setSubscribed(String listingId, {required bool subscribed}) {
    throw const SdkworkAgentsCapabilityUnavailableException('knowledge');
  }
}
