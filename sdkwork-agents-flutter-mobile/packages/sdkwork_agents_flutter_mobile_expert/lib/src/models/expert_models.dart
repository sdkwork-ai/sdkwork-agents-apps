/// Expert discovery models for the Agents Flutter mobile root.
///
/// Experts are Agents-owned records (`ai.experts.*`); the view model keeps both
/// language variants so the active locale can be resolved at render time without
/// refetching (`I18N_SPEC.md` section 7).
library;

class AgentsExpertDivision {
  const AgentsExpertDivision({
    required this.code,
    required this.name,
    required this.nameEn,
    required this.expertCount,
  });

  final String code;
  final String name;
  final String nameEn;
  final int expertCount;
}

class AgentsExpertCard {
  const AgentsExpertCard({
    required this.slug,
    required this.agentId,
    required this.name,
    required this.nameEn,
    required this.description,
    required this.descriptionEn,
    required this.emoji,
    required this.divisionCode,
    required this.tags,
  });

  final String slug;

  /// Existing agent record behind the expert; the conversation hand-off uses it.
  final String agentId;
  final String name;
  final String nameEn;
  final String description;
  final String descriptionEn;
  final String emoji;
  final String divisionCode;
  final List<String> tags;
}

class AgentsExpertDetail {
  const AgentsExpertDetail({required this.card, required this.persona});

  final AgentsExpertCard card;

  /// Authoritative persona text for the requested locale, when published.
  final String persona;
}

class AgentsExpertPage {
  const AgentsExpertPage({
    required this.items,
    required this.page,
    required this.hasMore,
  });

  final List<AgentsExpertCard> items;
  final int page;
  final bool hasMore;
}
