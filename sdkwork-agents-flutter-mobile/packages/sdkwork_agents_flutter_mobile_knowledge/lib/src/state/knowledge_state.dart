import '../models/knowledge_models.dart';

/// Package-local state slice for the knowledge browse screen.
///
/// Sensitive state must clear on logout and account/tenant switch.
class AgentsKnowledgeState {
  const AgentsKnowledgeState({
    required this.items,
    required this.query,
    required this.loading,
    required this.loadingMore,
    required this.hasMore,
    required this.errorMessage,
    required this.unavailable,
    required this.actionError,
    this.nextCursor,
    this.pendingSubscriptionId,
  });

  final List<AgentsKnowledgeCatalogItem> items;
  final String query;
  final bool loading;
  final bool loadingMore;
  final bool hasMore;

  /// Localized load failure; empty when the last load succeeded.
  final String errorMessage;

  /// True when the injected source reported the capability as not composed.
  final bool unavailable;

  /// Localized subscription failure; empty when the last action succeeded.
  final String actionError;

  final String? nextCursor;

  /// Listing id whose subscription operation is in flight.
  final String? pendingSubscriptionId;

  AgentsKnowledgeState copyWith({
    List<AgentsKnowledgeCatalogItem>? items,
    String? query,
    bool? loading,
    bool? loadingMore,
    bool? hasMore,
    String? errorMessage,
    bool? unavailable,
    String? actionError,
    String? nextCursor,
    bool clearNextCursor = false,
    String? pendingSubscriptionId,
    bool clearPendingSubscription = false,
  }) {
    return AgentsKnowledgeState(
      items: items ?? this.items,
      query: query ?? this.query,
      loading: loading ?? this.loading,
      loadingMore: loadingMore ?? this.loadingMore,
      hasMore: hasMore ?? this.hasMore,
      errorMessage: errorMessage ?? this.errorMessage,
      unavailable: unavailable ?? this.unavailable,
      actionError: actionError ?? this.actionError,
      nextCursor: clearNextCursor ? null : (nextCursor ?? this.nextCursor),
      pendingSubscriptionId: clearPendingSubscription
          ? null
          : (pendingSubscriptionId ?? this.pendingSubscriptionId),
    );
  }
}

AgentsKnowledgeState initialAgentsKnowledgeState() {
  return const AgentsKnowledgeState(
    items: <AgentsKnowledgeCatalogItem>[],
    query: '',
    loading: true,
    loadingMore: false,
    hasMore: false,
    errorMessage: '',
    unavailable: false,
    actionError: '',
  );
}
