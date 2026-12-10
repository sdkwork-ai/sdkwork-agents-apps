/// Knowledge discovery models for the Agents Flutter mobile root.
///
/// The 知识库 capability is owned by `sdkwork-knowledgebase`; this package only
/// declares the view model the screen renders and maps the app SDK record onto
/// it. No field is invented: an absent wire value stays absent.
library;

/// One knowledge market listing rendered by the discovery surface.
class AgentsKnowledgeCatalogItem {
  const AgentsKnowledgeCatalogItem({
    required this.id,
    required this.title,
    required this.description,
    required this.tags,
    required this.subscribed,
    this.author,
    this.subscriberCount,
    this.documentCount,
  });

  /// Listing id (`listingId` on the subscription operations).
  final String id;
  final String title;
  final String description;
  final String? author;
  final List<String> tags;

  /// Subscriber total, kept as a non-negative integer from the wire record.
  final int? subscriberCount;

  /// Document total, kept as a non-negative integer from the wire record.
  final int? documentCount;

  /// True when the caller already subscribed to this listing.
  final bool subscribed;

  /// Returns a copy with the caller-visible subscription projection applied.
  AgentsKnowledgeCatalogItem copyWithSubscription({
    required bool subscribed,
    int? subscriberCount,
  }) {
    return AgentsKnowledgeCatalogItem(
      id: id,
      title: title,
      description: description,
      author: author,
      tags: tags,
      subscriberCount: subscriberCount ?? this.subscriberCount,
      documentCount: documentCount,
      subscribed: subscribed,
    );
  }
}

class AgentsKnowledgeCatalogPage {
  const AgentsKnowledgeCatalogPage({
    required this.items,
    this.nextCursor,
    this.hasMore = false,
  });

  final List<AgentsKnowledgeCatalogItem> items;
  final String? nextCursor;
  final bool hasMore;
}
