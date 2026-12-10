/// Skill discovery models for the Agents Flutter mobile root.
///
/// Skills are `sdkwork-skills`-owned records; the screen renders them read-only
/// (the 技能 discovery surface has no install action).
library;

class AgentsSkillCard {
  const AgentsSkillCard({
    required this.id,
    required this.skillKey,
    required this.name,
    required this.summary,
    required this.categories,
    required this.tags,
    this.installCount,
    this.version,
  });

  final String id;
  final String skillKey;
  final String name;
  final String summary;
  final List<String> categories;
  final List<String> tags;

  /// Installation total as the wire record reports it.
  final int? installCount;
  final String? version;
}

class AgentsSkillCategory {
  const AgentsSkillCategory({required this.code, required this.name});

  final String code;
  final String name;
}

class AgentsSkillPage {
  const AgentsSkillPage({
    required this.items,
    this.nextCursor,
    this.hasMore = false,
  });

  final List<AgentsSkillCard> items;
  final String? nextCursor;
  final bool hasMore;
}
