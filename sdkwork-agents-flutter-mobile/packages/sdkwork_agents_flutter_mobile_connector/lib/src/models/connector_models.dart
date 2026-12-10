/// Connector discovery models for the Agents Flutter mobile root.
///
/// Connectors are `sdkwork-mcp`-owned catalog entries; the 连接器 discovery
/// surface reads them read-only.
library;

class AgentsConnectorCategory {
  const AgentsConnectorCategory({required this.code, required this.name});

  final String code;
  final String name;
}

class AgentsConnectorCard {
  const AgentsConnectorCard({
    required this.id,
    required this.entryKey,
    required this.name,
    required this.summary,
    required this.tags,
    required this.featured,
    this.vendor,
    this.categoryCode,
    this.categoryName,
    this.transport,
  });

  final String id;
  final String entryKey;
  final String name;
  final String summary;
  final List<String> tags;
  final bool featured;
  final String? vendor;
  final String? categoryCode;
  final String? categoryName;

  /// Transport of the first mounted server, when the entry declares one.
  final String? transport;
}

class AgentsConnectorServer {
  const AgentsConnectorServer({
    required this.serverKey,
    required this.serverName,
    required this.transport,
    this.url,
  });

  final String serverKey;
  final String serverName;
  final String transport;
  final String? url;
}

class AgentsConnectorDetail {
  const AgentsConnectorDetail({
    required this.card,
    required this.servers,
    required this.promptCount,
    this.description,
    this.homepage,
  });

  final AgentsConnectorCard card;
  final String? description;
  final String? homepage;
  final List<AgentsConnectorServer> servers;

  /// Number of guided prompts the entry publishes.
  final int promptCount;
}

class AgentsConnectorPage {
  const AgentsConnectorPage({
    required this.items,
    this.nextCursor,
    this.hasMore = false,
  });

  final List<AgentsConnectorCard> items;
  final String? nextCursor;
  final bool hasMore;
}
