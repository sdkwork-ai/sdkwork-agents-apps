import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

import '../copy/skill_messages.dart';
import '../models/skill_models.dart';
import '../services/skill_service.dart';
import '../state/skill_state.dart';

/// Debounce applied to the search field before a catalog request.
const Duration agentsSkillSearchDebounce = Duration(milliseconds: 300);

/// Presentation controller for the skill browse screen.
class AgentsSkillController extends ChangeNotifier {
  AgentsSkillController({
    required this.service,
    String localeTag = sdkworkAgentsDefaultLocaleTag,
  }) : translate = createAgentsSkillTranslator(localeTag);

  final AgentsSkillService service;
  final String Function(String key) translate;

  AgentsSkillState _state = initialAgentsSkillState();
  Timer? _debounce;
  bool _disposed = false;

  AgentsSkillState get state => _state;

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
      final page = await service.listSkills(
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
        items: const <AgentsSkillCard>[],
        loading: false,
        hasMore: false,
        unavailable: true,
        clearNextCursor: true,
      );
    } catch (_) {
      _state = _state.copyWith(
        items: const <AgentsSkillCard>[],
        loading: false,
        hasMore: false,
        clearNextCursor: true,
        errorMessage: translate('agents.skill.loadFailed'),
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
      final page = await service.listSkills(
        cursor: cursor,
        query: _state.query,
        categoryCode: _state.activeCategoryCode,
      );
      final merged = <AgentsSkillCard>[..._state.items];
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
        errorMessage: translate('agents.skill.loadFailed'),
      );
    }
    _notify();
  }

  void updateQuery(String query) {
    _state = _state.copyWith(query: query);
    notifyListeners();
    _debounce?.cancel();
    _debounce = Timer(agentsSkillSearchDebounce, () {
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

  Future<void> _loadCategories() async {
    try {
      final categories = await service.listCategories();
      _state = _state.copyWith(categories: categories, categoriesFailed: false);
    } on SdkworkAgentsCapabilityUnavailableException {
      _state = _state.copyWith(
        categories: const <AgentsSkillCategory>[],
        unavailable: true,
      );
    } catch (_) {
      _state = _state.copyWith(
        categories: const <AgentsSkillCategory>[],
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
