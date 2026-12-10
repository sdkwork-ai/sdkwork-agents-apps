import '../models/expert_models.dart';

/// Package-local state slice for the expert browse screen.
class AgentsExpertState {
  const AgentsExpertState({
    required this.items,
    required this.divisions,
    required this.query,
    required this.loading,
    required this.loadingMore,
    required this.hasMore,
    required this.page,
    required this.errorMessage,
    required this.unavailable,
    required this.divisionsFailed,
    this.activeDivisionCode,
  });

  final List<AgentsExpertCard> items;
  final List<AgentsExpertDivision> divisions;
  final String query;
  final bool loading;
  final bool loadingMore;
  final bool hasMore;
  final int page;

  /// Localized first-page failure; empty when the last load succeeded.
  final String errorMessage;

  /// True when the injected source reported the capability as not composed.
  final bool unavailable;

  /// True when the division reference list failed but the catalog did not.
  final bool divisionsFailed;

  /// `null` means "all divisions".
  final String? activeDivisionCode;

  AgentsExpertState copyWith({
    List<AgentsExpertCard>? items,
    List<AgentsExpertDivision>? divisions,
    String? query,
    bool? loading,
    bool? loadingMore,
    bool? hasMore,
    int? page,
    String? errorMessage,
    bool? unavailable,
    bool? divisionsFailed,
    String? activeDivisionCode,
    bool clearActiveDivision = false,
  }) {
    return AgentsExpertState(
      items: items ?? this.items,
      divisions: divisions ?? this.divisions,
      query: query ?? this.query,
      loading: loading ?? this.loading,
      loadingMore: loadingMore ?? this.loadingMore,
      hasMore: hasMore ?? this.hasMore,
      page: page ?? this.page,
      errorMessage: errorMessage ?? this.errorMessage,
      unavailable: unavailable ?? this.unavailable,
      divisionsFailed: divisionsFailed ?? this.divisionsFailed,
      activeDivisionCode: clearActiveDivision
          ? null
          : (activeDivisionCode ?? this.activeDivisionCode),
    );
  }
}

AgentsExpertState initialAgentsExpertState() {
  return const AgentsExpertState(
    items: <AgentsExpertCard>[],
    divisions: <AgentsExpertDivision>[],
    query: '',
    loading: true,
    loadingMore: false,
    hasMore: false,
    page: 1,
    errorMessage: '',
    unavailable: false,
    divisionsFailed: false,
  );
}
