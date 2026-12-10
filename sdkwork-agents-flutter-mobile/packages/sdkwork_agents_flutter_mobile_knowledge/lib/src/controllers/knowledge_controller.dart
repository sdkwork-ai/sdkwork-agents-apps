import 'package:flutter/foundation.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

import '../copy/knowledge_messages.dart';
import '../models/knowledge_models.dart';
import '../services/knowledge_service.dart';
import '../state/knowledge_state.dart';

/// Presentation controller for the knowledge browse screen.
///
/// Owns UI state mapping and calls the service only
/// (`FLUTTER_APP_MOBILE_ARCHITECTURE_SPEC.md` section 4 — `controllers/`).
class AgentsKnowledgeController extends ChangeNotifier {
  AgentsKnowledgeController({
    required this.service,
    String localeTag = sdkworkAgentsDefaultLocaleTag,
  }) : translate = createAgentsKnowledgeTranslator(localeTag);

  final AgentsKnowledgeService service;
  final String Function(String key) translate;

  AgentsKnowledgeState _state = initialAgentsKnowledgeState();
  bool _disposed = false;

  AgentsKnowledgeState get state => _state;

  /// Items matching the active search query; the knowledge API has no text
  /// search, so the loaded page is filtered here.
  List<AgentsKnowledgeCatalogItem> get visibleItems =>
      filterAgentsKnowledgeItems(_state.items, _state.query);

  void updateQuery(String query) {
    _state = _state.copyWith(query: query);
    notifyListeners();
  }

  /// Loads the first page, replacing the current listing.
  Future<void> load() async {
    _state = _state.copyWith(
      loading: true,
      loadingMore: false,
      errorMessage: '',
      unavailable: false,
      actionError: '',
      clearNextCursor: true,
    );
    notifyListeners();
    try {
      final page = await service.list();
      _state = _state.copyWith(
        items: page.items,
        loading: false,
        hasMore: page.hasMore,
        nextCursor: page.nextCursor,
        clearNextCursor: page.nextCursor == null,
        errorMessage: '',
        unavailable: false,
      );
    } on SdkworkAgentsCapabilityUnavailableException {
      _state = _state.copyWith(
        items: const <AgentsKnowledgeCatalogItem>[],
        loading: false,
        hasMore: false,
        unavailable: true,
        clearNextCursor: true,
      );
    } catch (_) {
      _state = _state.copyWith(
        items: const <AgentsKnowledgeCatalogItem>[],
        loading: false,
        hasMore: false,
        clearNextCursor: true,
        errorMessage: translate('agents.knowledge.loadFailed'),
      );
    }
    _notify();
  }

  /// Appends the next page; no-op when the listing is exhausted or busy.
  Future<void> loadMore() async {
    final cursor = _state.nextCursor;
    if (cursor == null ||
        cursor.isEmpty ||
        !_state.hasMore ||
        _state.loading ||
        _state.loadingMore) {
      return;
    }
    _state = _state.copyWith(loadingMore: true, errorMessage: '');
    notifyListeners();
    try {
      final page = await service.list(cursor: cursor);
      final merged = <AgentsKnowledgeCatalogItem>[..._state.items];
      final seen = <String>{
        for (final item in merged) item.id,
      };
      for (final item in page.items) {
        if (seen.add(item.id)) {
          merged.add(item);
        }
      }
      _state = _state.copyWith(
        items: merged,
        loadingMore: false,
        hasMore: page.hasMore,
        nextCursor: page.nextCursor,
        clearNextCursor: page.nextCursor == null,
      );
    } on SdkworkAgentsCapabilityUnavailableException {
      _state = _state.copyWith(
        loadingMore: false,
        hasMore: false,
        unavailable: true,
        clearNextCursor: true,
      );
    } catch (_) {
      _state = _state.copyWith(
        loadingMore: false,
        errorMessage: translate('agents.knowledge.loadFailed'),
      );
    }
    _notify();
  }

  /// Applies the subscription toggle for [item].
  ///
  /// Returns the updated row on success and `null` on failure, so a detail sheet
  /// showing the same row can mirror the authoritative result.
  Future<AgentsKnowledgeCatalogItem?> toggleSubscription(
    AgentsKnowledgeCatalogItem item,
  ) async {
    if (_state.pendingSubscriptionId != null) {
      return null;
    }
    final subscribed = !item.subscribed;
    _state = _state.copyWith(
      pendingSubscriptionId: item.id,
      actionError: '',
    );
    notifyListeners();
    try {
      await service.setSubscribed(item.id, subscribed: subscribed);
    } catch (_) {
      _state = _state.copyWith(
        actionError: translate('agents.knowledge.subscribeFailed'),
        clearPendingSubscription: true,
      );
      _notify();
      return null;
    }
    final currentCount = item.subscriberCount;
    final updated = item.copyWithSubscription(
      subscribed: subscribed,
      subscriberCount: currentCount == null
          ? null
          : (currentCount + (subscribed ? 1 : -1)) < 0
              ? 0
              : currentCount + (subscribed ? 1 : -1),
    );
    _state = _state.copyWith(
      items: <AgentsKnowledgeCatalogItem>[
        for (final entry in _state.items)
          if (entry.id == item.id) updated else entry,
      ],
      actionError: '',
      clearPendingSubscription: true,
    );
    _notify();
    return updated;
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  void _notify() {
    if (!_disposed) {
      notifyListeners();
    }
  }
}
