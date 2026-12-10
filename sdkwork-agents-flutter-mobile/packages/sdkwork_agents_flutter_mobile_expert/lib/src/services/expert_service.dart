/// Expert discovery orchestration for the Agents Flutter mobile root.
///
/// Reads the Agents expert catalog:
/// `ai.experts.divisions.list`, `ai.experts.list`, `ai.experts.retrieve`. The
/// transport is injected through [AgentsExpertCatalogSource]; the composition
/// root supplies the Agents-app-SDK-backed implementation
/// (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` sections 5 and 8).
library;

import 'package:sdkwork_agents_app_sdk/sdkwork_agents_app_sdk.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';
import 'package:sdkwork_agents_flutter_mobile_core/sdkwork_agents_flutter_mobile_core.dart';

import '../models/expert_models.dart';

/// Page size used by the discovery listing (`PAGINATION_SPEC.md`).
const int agentsExpertDefaultPageSize = 24;

/// Division list page size; the catalog is a bounded reference list.
const int agentsExpertDivisionPageSize = 100;

/// Supplies the expert catalog. Implementations own their transport.
abstract class AgentsExpertCatalogSource {
  Future<List<AgentsExpertDivision>> listDivisions();

  Future<AgentsExpertPage> listExperts({
    int page,
    int pageSize,
    String? query,
    String? divisionCode,
  });

  Future<AgentsExpertDetail> retrieveExpert(String slug);
}

/// Injectable expert service used by the browse controller.
class AgentsExpertService {
  const AgentsExpertService({required this.source});

  final AgentsExpertCatalogSource source;

  Future<List<AgentsExpertDivision>> listDivisions() => source.listDivisions();

  Future<AgentsExpertPage> listExperts({
    int page = 1,
    int pageSize = agentsExpertDefaultPageSize,
    String? query,
    String? divisionCode,
  }) {
    final trimmed = query?.trim() ?? '';
    return source.listExperts(
      page: page,
      pageSize: pageSize,
      query: trimmed.isEmpty ? null : trimmed,
      divisionCode:
          divisionCode == null || divisionCode.isEmpty ? null : divisionCode,
    );
  }

  Future<AgentsExpertDetail> retrieveExpert(String slug) =>
      source.retrieveExpert(slug);
}

AgentsExpertService createAgentsExpertService(
    AgentsExpertCatalogSource source) {
  return AgentsExpertService(source: source);
}

/// Localized expert/division label with the same fallback as the H5 root.
String resolveAgentsExpertLabel(
  String localeTag,
  String name,
  String nameEn,
) {
  final english = resolveSdkworkAgentsLocaleTag(localeTag) == 'en-US';
  if (english) {
    return nameEn.isEmpty ? name : nameEn;
  }
  return name.isEmpty ? nameEn : name;
}

/// Localized expert description with the same fallback as the H5 root.
String resolveAgentsExpertDescription(
  String localeTag,
  String description,
  String descriptionEn,
) {
  final english = resolveSdkworkAgentsLocaleTag(localeTag) == 'en-US';
  if (english) {
    return descriptionEn.isEmpty ? description : descriptionEn;
  }
  return description.isEmpty ? descriptionEn : description;
}

/// Maps one `ai.experts.list` record onto the card model.
///
/// Returns `null` when the record carries no `agentId` (a card that cannot start
/// a conversation is not renderable) or no slug.
AgentsExpertCard? mapAgentsExpertCard(Map<String, dynamic> record) {
  final slug = sdkworkAgentsAsString(record['slug']);
  final agentId = sdkworkAgentsAsString(record['agentId']);
  if (slug == null || slug.isEmpty || agentId == null || agentId.isEmpty) {
    return null;
  }
  return AgentsExpertCard(
    slug: slug,
    agentId: agentId,
    name: sdkworkAgentsAsString(record['name']) ?? '',
    nameEn: sdkworkAgentsAsString(record['nameEn']) ?? '',
    description: sdkworkAgentsAsString(record['description']) ?? '',
    descriptionEn: sdkworkAgentsAsString(record['descriptionEn']) ?? '',
    emoji: sdkworkAgentsAsString(record['emoji']) ?? '',
    divisionCode: sdkworkAgentsAsString(record['divisionCode']) ?? '',
    tags: _readTags(record['tags']),
  );
}

AgentsExpertDetail? mapAgentsExpertDetail(Map<String, dynamic> record) {
  final card = mapAgentsExpertCard(record);
  if (card == null) {
    return null;
  }
  return AgentsExpertDetail(
    card: card,
    persona: sdkworkAgentsAsString(record['persona']) ?? '',
  );
}

List<String> _readTags(Object? value) {
  if (value is! List) {
    return const <String>[];
  }
  final tags = <String>[];
  for (final entry in value) {
    final tag = sdkworkAgentsAsString(entry);
    if (tag != null && tag.isNotEmpty) {
      tags.add(tag);
    }
  }
  return tags;
}

/// Source backed by the generated Agents app SDK.
AgentsExpertCatalogSource createAgentsExpertsSource(SdkworkAppClient client) {
  return _AgentsExpertsSource(client: client);
}

class _AgentsExpertsSource implements AgentsExpertCatalogSource {
  _AgentsExpertsSource({required this.client});

  final SdkworkAppClient client;

  @override
  Future<List<AgentsExpertDivision>> listDivisions() async {
    final response =
        await client.ai.expertsDivisionsList(1, agentsExpertDivisionPageSize);
    final records = sdkworkAgentsAsMapList(
      sdkworkAgentsAsMap(response?.data)?['items'],
    );
    final divisions = <AgentsExpertDivision>[];
    for (final record in records) {
      final code = sdkworkAgentsAsString(record['code']);
      if (code == null || code.isEmpty) {
        continue;
      }
      divisions.add(
        AgentsExpertDivision(
          code: code,
          name: sdkworkAgentsAsString(record['name']) ?? '',
          nameEn: sdkworkAgentsAsString(record['nameEn']) ?? '',
          expertCount: _readCount(record['expertCount']),
        ),
      );
    }
    return divisions;
  }

  @override
  Future<AgentsExpertPage> listExperts({
    int page = 1,
    int pageSize = agentsExpertDefaultPageSize,
    String? query,
    String? divisionCode,
  }) async {
    final response = await client.ai.expertsList(
      page,
      pageSize,
      query,
      divisionCode,
    );
    final data = sdkworkAgentsAsMap(response?.data);
    final cards = <AgentsExpertCard>[];
    for (final record in sdkworkAgentsAsMapList(data?['items'])) {
      final mapped = mapAgentsExpertCard(record);
      if (mapped != null) {
        cards.add(mapped);
      }
    }
    final pageInfo = sdkworkAgentsAsMap(data?['pageInfo']);
    final totalPages = _readOptionalCount(pageInfo?['totalPages']);
    final hasMore = pageInfo?['hasMore'] == true ||
        (totalPages != null && page < totalPages);
    return AgentsExpertPage(items: cards, page: page, hasMore: hasMore);
  }

  @override
  Future<AgentsExpertDetail> retrieveExpert(String slug) async {
    final response = await client.ai.expertsRetrieve(slug);
    final record = sdkworkAgentsResourceItem(response?.data) ??
        sdkworkAgentsAsMap(response?.data);
    final detail = record == null ? null : mapAgentsExpertDetail(record);
    if (detail == null) {
      throw StateError('Expert retrieve did not return a usable record.');
    }
    return detail;
  }
}

int _readCount(Object? value) {
  if (value is int) {
    return value < 0 ? 0 : value;
  }
  final parsed = value is String ? int.tryParse(value) : null;
  return parsed == null || parsed < 0 ? 0 : parsed;
}

int? _readOptionalCount(Object? value) {
  if (value is int) {
    return value;
  }
  if (value is String) {
    return int.tryParse(value);
  }
  return null;
}

/// Source used when the current composition root has no expert transport.
AgentsExpertCatalogSource createUnsupportedAgentsExpertCatalogSource() {
  return const _UnsupportedAgentsExpertCatalogSource();
}

class _UnsupportedAgentsExpertCatalogSource
    implements AgentsExpertCatalogSource {
  const _UnsupportedAgentsExpertCatalogSource();

  @override
  Future<List<AgentsExpertDivision>> listDivisions() async {
    throw const SdkworkAgentsCapabilityUnavailableException('expert');
  }

  @override
  Future<AgentsExpertPage> listExperts({
    int page = 1,
    int pageSize = agentsExpertDefaultPageSize,
    String? query,
    String? divisionCode,
  }) async {
    throw const SdkworkAgentsCapabilityUnavailableException('expert');
  }

  @override
  Future<AgentsExpertDetail> retrieveExpert(String slug) async {
    throw const SdkworkAgentsCapabilityUnavailableException('expert');
  }
}
