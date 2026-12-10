import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

import '../copy/connector_messages.dart';
import '../models/connector_models.dart';
import '../services/connector_service.dart';
import '../state/connector_state.dart';

/// Debounce applied to the search field before a catalog request.
const Duration agentsConnectorSearchDebounce = Duration(milliseconds: 300);

/// Presentation controller for the connector browse screen.
class AgentsConnectorController extends ChangeNotifier {
  AgentsConnectorController({
    required this.service,
    String localeTag = sdkworkAgentsDefaultLocaleTag,
  }) : translate = createAgentsConnectorTranslator(localeTag);

  final AgentsConnectorService service;
  final String Function(String key) translate;

  AgentsConnectorState _state = initialAgentsConnectorState();
  Timer? _debounce;
  bool _disposed = false;

  AgentsConnectorState get state => _state;

  /// Loads the category reference list, then the first catalog page.
  Future<void> loadInitial() async {
    await _loadCategories();
    await load();
  }

  /// Reloads the first page with the current query and category.
  Future<void> load() async {
    _state = _state.copyWith(
      loading: true,
      loadingMore: false,
      errorMessage: '',
      unavailable: false,
      clearNextCursor: true,
    );
    notifyListeners();
    try {
      final page = await service.listCatalogEntries(
        query: _state.query,
        categoryCode: _state.activeCategoryCode,
      );
      _state = _state.copyWith(
        items: page.items,
        nextCursor: page.nextCursor,
        clearNextCursor: page.nextCursor == null,
        hasMore: page.hasMore,
        loading: false,
        errorMessage: '',
        unavailable: false,
      );
    } on SdkworkAgentsCapabilityUnavailableException {
      _state = _state.copyWith(
        items: const <AgentsConnectorCard>[],
        loading: false,
        hasMore: false,
        unavailable: true,
        clearNextCursor: true,
      );
    } catch (_) {
      _state = _state.copyWith(
        items: const <AgentsConnectorCard>[],
        loading: false,
        hasMore: false,
        clearNextCursor: true,
        errorMessage: translate('agents.connector.loadFailed'),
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
      final page = await service.listCatalogEntries(
        cursor: cursor,
        query: _state.query,
        categoryCode: _state.activeCategoryCode,
      );
      final merged = <AgentsConnectorCard>[..._state.items];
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
        nextCursor: page.nextCursor,
        clearNextCursor: page.nextCursor == null,
        hasMore: page.hasMore,
        loadingMore: false,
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
        errorMessage: translate('agents.connector.loadFailed'),
      );
    }
    _notify();
  }

  void updateQuery(String query) {
    _state = _state.copyWith(query: query);
    notifyListeners();
    _debounce?.cancel();
    _debounce = Timer(agentsConnectorSearchDebounce, () {
      unawaited(load());
    });
  }

  /// Switches the active category (`null` means all categories).
  void selectCategory(String? code) {
    if ((code == null || code.isEmpty) && _state.activeCategoryCode == null) {
      return;
    }
    if (code != null && code.isNotEmpty && code == _state.activeCategoryCode) {
      return;
    }
    _debounce?.cancel();
    _state = (code == null || code.isEmpty)
        ? _state.copyWith(clearActiveCategory: true)
        : _state.copyWith(activeCategoryCode: code);
    notifyListeners();
    unawaited(load());
  }

  /// Resolves the authoritative catalog entry for one `entryKey`.
  Future<AgentsConnectorDetail> loadDetail(String entryKey) {
    return service.retrieveEntry(entryKey);
  }

  Future<void> _loadCategories() async {
    try {
      final categories = await service.listCategories();
      _state = _state.copyWith(categories: categories, categoriesFailed: false);
    } on SdkworkAgentsCapabilityUnavailableException {
      _state = _state.copyWith(
        categories: const <AgentsConnectorCategory>[],
        unavailable: true,
      );
    } catch (_) {
      _state = _state.copyWith(
        categories: const <AgentsConnectorCategory>[],
        categoriesFailed: true,
      );
    }
    _notify();
  }

  @override
  void dispose() {
    _disposed = true;
    _debounce?.cancel();
    super.dispose();
  }

  void _notify() {
    if (!_disposed) {
      notifyListeners();
    }
  }
}
