import '../models/skill_models.dart';

/// Package-local state slice for the skill browse screen.
class AgentsSkillState {
  const AgentsSkillState({
    required this.items,
    required this.categories,
    required this.query,
    required this.loading,
    required this.loadingMore,
    required this.hasMore,
    required this.errorMessage,
    required this.unavailable,
    required this.categoriesFailed,
    this.nextCursor,
    this.activeCategoryCode,
  });

  final List<AgentsSkillCard> items;
  final List<AgentsSkillCategory> categories;
  final String query;
  final bool loading;
  final bool loadingMore;
  final bool hasMore;

  /// Localized first-page failure; empty when the last load succeeded.
  final String errorMessage;

  /// True when the injected source reported the capability as not composed.
  final bool unavailable;

  /// True when the category reference list failed but the catalog did not.
  final bool categoriesFailed;

  final String? nextCursor;

  /// `null` means "all categories".
  final String? activeCategoryCode;

  AgentsSkillState copyWith({
    List<AgentsSkillCard>? items,
    List<AgentsSkillCategory>? categories,
    String? query,
    bool? loading,
    bool? loadingMore,
    bool? hasMore,
    String? errorMessage,
    bool? unavailable,
    bool? categoriesFailed,
    String? nextCursor,
    bool clearNextCursor = false,
    String? activeCategoryCode,
    bool clearActiveCategory = false,
  }) {
    return AgentsSkillState(
      items: items ?? this.items,
      categories: categories ?? this.categories,
      query: query ?? this.query,
      loading: loading ?? this.loading,
      loadingMore: loadingMore ?? this.loadingMore,
      hasMore: hasMore ?? this.hasMore,
      errorMessage: errorMessage ?? this.errorMessage,
      unavailable: unavailable ?? this.unavailable,
      categoriesFailed: categoriesFailed ?? this.categoriesFailed,
      nextCursor: clearNextCursor ? null : (nextCursor ?? this.nextCursor),
      activeCategoryCode: clearActiveCategory
          ? null
          : (activeCategoryCode ?? this.activeCategoryCode),
    );
  }
}

AgentsSkillState initialAgentsSkillState() {
  return const AgentsSkillState(
    items: <AgentsSkillCard>[],
    categories: <AgentsSkillCategory>[],
    query: '',
    loading: true,
    loadingMore: false,
    hasMore: false,
    errorMessage: '',
    unavailable: false,
    categoriesFailed: false,
  );
}
