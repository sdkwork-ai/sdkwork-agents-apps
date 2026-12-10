/// Skill discovery orchestration for the Agents Flutter mobile root.
///
/// Reads the skills marketplace: `skills.marketplace.list` and
/// `skills.skillCategories.list`. Transport is injected through
/// [AgentsSkillCatalogSource]; the composition root supplies the skills-app-SDK
/// implementation (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` sections 5, 8).
library;

import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';
import 'package:sdkwork_agents_flutter_mobile_core/sdkwork_agents_flutter_mobile_core.dart';
import 'package:skills_app_sdk/skills_app_sdk.dart';

import '../models/skill_models.dart';

/// Page size used by the discovery listing (`PAGINATION_SPEC.md`).
const int agentsSkillDefaultPageSize = 24;

/// Category list page size; the reference list is bounded.
const int agentsSkillCategoryPageSize = 100;

/// Category type the marketplace browse surface reads.
const String agentsSkillCategoryType = 'skill_market';

/// Supplies the skills marketplace. Implementations own their transport.
abstract class AgentsSkillCatalogSource {
  Future<List<AgentsSkillCategory>> listCategories();

  Future<AgentsSkillPage> listSkills({
    int pageSize,
    String? cursor,
    String? query,
    String? categoryCode,
  });
}

/// Injectable skill service used by the browse controller.
class AgentsSkillService {
  const AgentsSkillService({required this.source});

  final AgentsSkillCatalogSource source;

  Future<List<AgentsSkillCategory>> listCategories() => source.listCategories();

  Future<AgentsSkillPage> listSkills({
    int pageSize = agentsSkillDefaultPageSize,
    String? cursor,
    String? query,
    String? categoryCode,
  }) {
    final trimmed = query?.trim() ?? '';
    return source.listSkills(
      pageSize: pageSize,
      cursor: cursor,
      query: trimmed.isEmpty ? null : trimmed,
      categoryCode:
          categoryCode == null || categoryCode.isEmpty ? null : categoryCode,
    );
  }
}

AgentsSkillService createAgentsSkillService(AgentsSkillCatalogSource source) {
  return AgentsSkillService(source: source);
}

/// Maps one `skills.marketplace.list` record onto the card model.
AgentsSkillCard? mapAgentsSkillCard(Map<String, dynamic> record) {
  final id = sdkworkAgentsAsString(record['id']);
  final name = sdkworkAgentsAsString(record['name']);
  if (id == null || id.isEmpty || name == null || name.isEmpty) {
    return null;
  }
  final summary = sdkworkAgentsAsString(record['summary']) ??
      sdkworkAgentsAsString(record['description']) ??
      '';
  return AgentsSkillCard(
    id: id,
    skillKey: sdkworkAgentsAsString(record['skillKey']) ?? '',
    name: name,
    summary: summary,
    categories: _readStrings(record['categories']),
    tags: _readStrings(record['tags']),
    installCount: _readCount(record['installCount']),
    version: sdkworkAgentsAsString(record['version']),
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

int? _readCount(Object? value) {
  if (value is int) {
    return value < 0 ? 0 : value;
  }
  if (value is String) {
    final parsed = int.tryParse(value);
    return parsed == null || parsed < 0 ? null : parsed;
  }
  return null;
}

/// Source backed by the generated skills app SDK.
AgentsSkillCatalogSource createAgentsSkillsSource(SdkworkAppClient client) {
  return _AgentsSkillsSource(client: client);
}

class _AgentsSkillsSource implements AgentsSkillCatalogSource {
  _AgentsSkillsSource({required this.client});

  final SdkworkAppClient client;

  @override
  Future<List<AgentsSkillCategory>> listCategories() async {
    final response = await client.skillCategory.skillCategoriesList(
      1,
      agentsSkillCategoryPageSize,
      null,
      null,
      agentsSkillCategoryType,
    );
    final categories = <AgentsSkillCategory>[];
    for (final record in sdkworkAgentsAsMapList(
      sdkworkAgentsAsMap(response?.data)?['items'],
    )) {
      final code = sdkworkAgentsAsString(record['code']);
      if (code == null || code.isEmpty) {
        continue;
      }
      categories.add(
        AgentsSkillCategory(
          code: code,
          name: sdkworkAgentsAsString(record['name']) ?? code,
        ),
      );
    }
    return categories;
  }

  @override
  Future<AgentsSkillPage> listSkills({
    int pageSize = agentsSkillDefaultPageSize,
    String? cursor,
    String? query,
    String? categoryCode,
  }) async {
    final response = await client.skill.marketplaceList(
      null,
      pageSize,
      cursor,
      query,
      categoryCode,
      null,
    );
    final data = sdkworkAgentsAsMap(response?.data);
    final items = <AgentsSkillCard>[];
    for (final record in sdkworkAgentsAsMapList(data?['items'])) {
      final mapped = mapAgentsSkillCard(record);
      if (mapped != null) {
        items.add(mapped);
      }
    }
    final pageInfo = sdkworkAgentsAsMap(data?['pageInfo']);
    final nextCursor = sdkworkAgentsAsString(pageInfo?['nextCursor']);
    return AgentsSkillPage(
      items: items,
      nextCursor: nextCursor == null || nextCursor.isEmpty ? null : nextCursor,
      hasMore: pageInfo?['hasMore'] == true,
    );
  }
}

/// Source used when the current composition root has no skills transport.
AgentsSkillCatalogSource createUnsupportedAgentsSkillCatalogSource() {
  return const _UnsupportedAgentsSkillCatalogSource();
}

class _UnsupportedAgentsSkillCatalogSource implements AgentsSkillCatalogSource {
  const _UnsupportedAgentsSkillCatalogSource();

  @override
  Future<List<AgentsSkillCategory>> listCategories() async {
    throw const SdkworkAgentsCapabilityUnavailableException('skill');
  }

  @override
  Future<AgentsSkillPage> listSkills({
    int pageSize = agentsSkillDefaultPageSize,
    String? cursor,
    String? query,
    String? categoryCode,
  }) async {
    throw const SdkworkAgentsCapabilityUnavailableException('skill');
  }
}
