import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

import '../copy/expert_messages.dart';
import '../models/expert_models.dart';
import '../services/expert_service.dart';
import '../state/expert_state.dart';

/// Debounce applied to the search field before a catalog request
/// (`PAGINATION_SPEC.md` — interactive search reloads one bounded page).
const Duration agentsExpertSearchDebounce = Duration(milliseconds: 300);

/// Presentation controller for the expert browse screen.
class AgentsExpertController extends ChangeNotifier {
  AgentsExpertController({
    required this.service,
    String localeTag = sdkworkAgentsDefaultLocaleTag,
  })  : localeTag = resolveSdkworkAgentsLocaleTag(localeTag),
        translate = createAgentsExpertTranslator(localeTag);

  final AgentsExpertService service;
  final String localeTag;
  final String Function(String key) translate;

  AgentsExpertState _state = initialAgentsExpertState();
  Timer? _debounce;
  bool _disposed = false;

  AgentsExpertState get state => _state;

  /// Localized label for the active expert row.
  String labelFor(AgentsExpertCard card) =>
      resolveAgentsExpertLabel(localeTag, card.name, card.nameEn);

  /// Localized description for the active expert row.
  String descriptionFor(AgentsExpertCard card) =>
      resolveAgentsExpertDescription(
          localeTag, card.description, card.descriptionEn);

  /// Localized division label.
  String divisionLabelFor(AgentsExpertDivision division) =>
      resolveAgentsExpertLabel(localeTag, division.name, division.nameEn);

  /// Loads the division reference list, then the first catalog page.
  Future<void> loadInitial() async {
    await _loadDivisions();
    await load();
  }

  /// Reloads the first page with the current query and division.
  Future<void> load() async {
    _state = _state.copyWith(
      loading: true,
      loadingMore: false,
      errorMessage: '',
      unavailable: false,
    );
    notifyListeners();
    try {
      final page = await service.listExperts(
        page: 1,
        query: _state.query,
        divisionCode: _state.activeDivisionCode,
      );
      _state = _state.copyWith(
        items: page.items,
        page: page.page,
        hasMore: page.hasMore,
        loading: false,
        errorMessage: '',
        unavailable: false,
      );
    } on SdkworkAgentsCapabilityUnavailableException {
      _state = _state.copyWith(
        items: const <AgentsExpertCard>[],
        loading: false,
        hasMore: false,
        unavailable: true,
      );
    } catch (_) {
      _state = _state.copyWith(
        items: const <AgentsExpertCard>[],
        loading: false,
        hasMore: false,
        errorMessage: translate('agents.expert.loadFailed'),
      );
    }
    _notify();
  }

  /// Appends the next page; no-op when the listing is exhausted or busy.
  Future<void> loadMore() async {
    if (!_state.hasMore || _state.loading || _state.loadingMore) {
      return;
    }
    _state = _state.copyWith(loadingMore: true, errorMessage: '');
    notifyListeners();
    try {
      final page = await service.listExperts(
        page: _state.page + 1,
        query: _state.query,
        divisionCode: _state.activeDivisionCode,
      );
      final merged = <AgentsExpertCard>[..._state.items];
      final seen = <String>{
        for (final item in merged) item.slug,
      };
      for (final item in page.items) {
        if (seen.add(item.slug)) {
          merged.add(item);
        }
      }
      _state = _state.copyWith(
        items: merged,
        page: page.page,
        hasMore: page.hasMore,
        loadingMore: false,
      );
    } on SdkworkAgentsCapabilityUnavailableException {
      _state = _state.copyWith(
        loadingMore: false,
        hasMore: false,
        unavailable: true,
      );
    } catch (_) {
      _state = _state.copyWith(
        loadingMore: false,
        errorMessage: translate('agents.expert.loadFailed'),
      );
    }
    _notify();
  }

  /// Applies the search text; the request fires after the debounce window.
  void updateQuery(String query) {
    _state = _state.copyWith(query: query);
    notifyListeners();
    _debounce?.cancel();
    _debounce = Timer(agentsExpertSearchDebounce, () {
      unawaited(load());
    });
  }

  /// Switches the active division (`null` means all divisions).
  void selectDivision(String? code) {
    if ((code == null || code.isEmpty) && _state.activeDivisionCode == null) {
      return;
    }
    if (code != null && code.isNotEmpty && code == _state.activeDivisionCode) {
      return;
    }
    _debounce?.cancel();
    _state = (code == null || code.isEmpty)
        ? _state.copyWith(clearActiveDivision: true)
        : _state.copyWith(activeDivisionCode: code);
    notifyListeners();
    unawaited(load());
  }

  Future<void> _loadDivisions() async {
    try {
      final divisions = await service.listDivisions();
      _state = _state.copyWith(divisions: divisions, divisionsFailed: false);
    } on SdkworkAgentsCapabilityUnavailableException {
      _state = _state.copyWith(
        divisions: const <AgentsExpertDivision>[],
        unavailable: true,
      );
    } catch (_) {
      _state = _state.copyWith(
        divisions: const <AgentsExpertDivision>[],
        divisionsFailed: true,
      );
    }
    _notify();
  }

  /// Resolves the authoritative persona for one expert slug.
  Future<AgentsExpertDetail> loadDetail(String slug) {
    return service.retrieveExpert(slug);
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
