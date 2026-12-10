import 'package:flutter/material.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

import '../models/knowledge_models.dart';
import '../state/knowledge_state.dart';

/// Route-level knowledge discovery screen (`app.agents.knowledge.browse`).
///
/// Renders only records returned by the injected knowledgebase transport; the
/// controller owns loading, pagination and the subscribe projection
/// (`FLUTTER_APP_MOBILE_ARCHITECTURE_SPEC.md` section 4).
class AgentsKnowledgeScreen extends StatelessWidget {
  const AgentsKnowledgeScreen({
    super.key,
    required this.state,
    required this.items,
    required this.translate,
    required this.onQueryChanged,
    required this.onRefresh,
    required this.onLoadMore,
    required this.onToggleSubscription,
    this.searchController,
    this.onNavigateBack,
    this.backTooltip,
    this.trailingActions = const <Widget>[],
  });

  final AgentsKnowledgeState state;

  /// Rows to render; already filtered by the controller.
  final List<AgentsKnowledgeCatalogItem> items;
  final String Function(String key) translate;
  final ValueChanged<String> onQueryChanged;
  final Future<void> Function() onRefresh;
  final Future<void> Function() onLoadMore;
  final Future<AgentsKnowledgeCatalogItem?> Function(
    AgentsKnowledgeCatalogItem item,
  ) onToggleSubscription;
  final TextEditingController? searchController;

  /// When set, the app bar exposes a back affordance for a pushed page.
  final VoidCallback? onNavigateBack;
  final String? backTooltip;

  final List<Widget> trailingActions;

  @override
  Widget build(BuildContext context) {
    final SdkworkAgentsScreenStatus status;
    if (state.unavailable) {
      status = SdkworkAgentsScreenStatus.unavailable;
    } else {
      status = resolveSdkworkAgentsScreenStatus(
        items.length,
        state.loading,
        state.errorMessage,
      );
    }
    final hasMore = state.hasMore && status == SdkworkAgentsScreenStatus.ready;
    return SdkworkAgentsListTabScaffold(
      title: translate('agents.knowledge.title'),
      status: status,
      statusMessage: state.errorMessage.isNotEmpty
          ? state.errorMessage
          : translate('agents.knowledge.loading'),
      itemCount: items.length + (hasMore ? 1 : 0),
      emptyHeadline: translate('agents.knowledge.empty'),
      emptyGlyph: '▤',
      searchHint: translate('agents.knowledge.searchPlaceholder'),
      searchController: searchController,
      onSearchChanged: onQueryChanged,
      banner: state.actionError.isEmpty ? null : state.actionError,
      bannerEmphasis: state.actionError.isNotEmpty,
      unavailableHeadline: translate('agents.knowledge.title'),
      unavailableHint: translate('agents.knowledge.unavailableHint'),
      unavailableRetryLabel: translate('agents.knowledge.retry'),
      onRefresh: onRefresh,
      onRetry: onRefresh,
      retryLabel: translate('agents.knowledge.retry'),
      onLeadingPressed: onNavigateBack,
      leadingIcon: onNavigateBack == null ? null : Icons.arrow_back,
      leadingTooltip: backTooltip,
      trailingActions: trailingActions,
      itemBuilder: (BuildContext context, int index) {
        if (index >= items.length) {
          return _KnowledgeLoadMoreTile(
            label: translate('agents.knowledge.loadMore'),
            busy: state.loadingMore,
            onPressed: onLoadMore,
          );
        }
        final item = items[index];
        return _KnowledgeCard(
          item: item,
          translate: translate,
          pending: state.pendingSubscriptionId != null,
          onOpen: () => _openDetail(context, item),
          onToggleSubscription: () => onToggleSubscription(item),
        );
      },
    );
  }

  void _openDetail(BuildContext context, AgentsKnowledgeCatalogItem item) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: false,
      builder: (BuildContext sheetContext) => _KnowledgeDetailSheet(
        initialItem: item,
        translate: translate,
        onToggleSubscription: onToggleSubscription,
      ),
    );
  }
}

class _KnowledgeCard extends StatelessWidget {
  const _KnowledgeCard({
    required this.item,
    required this.translate,
    required this.pending,
    required this.onOpen,
    required this.onToggleSubscription,
  });

  final AgentsKnowledgeCatalogItem item;
  final String Function(String key) translate;
  final bool pending;
  final VoidCallback onOpen;
  final VoidCallback onToggleSubscription;

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final author = item.author;
    final openLabel =
        '${translate('agents.knowledge.openHint')}: ${item.title}';
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: SdkworkAgentsFlutterTokens.spacingMd,
        vertical: 4,
      ),
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: Padding(
          padding: const EdgeInsets.all(SdkworkAgentsFlutterTokens.spacingMd),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Semantics(
                button: true,
                label: openLabel,
                child: InkWell(
                  onTap: onOpen,
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Container(
                        width: 40,
                        height: 40,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: scheme.primaryContainer,
                          borderRadius: BorderRadius.circular(
                            SdkworkAgentsFlutterTokens.radiusMd,
                          ),
                        ),
                        child: Icon(
                          Icons.menu_book_outlined,
                          size: 20,
                          color: scheme.primary,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Text(
                              item.title,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w600,
                                color: scheme.onSurface,
                              ),
                            ),
                            if (author != null && author.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 2),
                                child: Text(
                                  translate('agents.knowledge.author')
                                      .replaceAll('{{author}}', author),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: scheme.onSurfaceVariant,
                                  ),
                                ),
                              ),
                            if (item.description.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 4),
                                child: Text(
                                  item.description,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 12,
                                    height: 1.4,
                                    color: scheme.onSurfaceVariant,
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: <Widget>[
                  Expanded(
                    child: _KnowledgeCounts(item: item, translate: translate),
                  ),
                  _SubscribeButton(
                    subscribed: item.subscribed,
                    busy: pending,
                    translate: translate,
                    onPressed: onToggleSubscription,
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _KnowledgeCounts extends StatelessWidget {
  const _KnowledgeCounts({required this.item, required this.translate});

  final AgentsKnowledgeCatalogItem item;
  final String Function(String key) translate;

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final labels = <String>[];
    final subscriberCount = item.subscriberCount;
    if (subscriberCount != null) {
      labels.add(
        translate('agents.knowledge.subscribers')
            .replaceAll('{{count}}', '$subscriberCount'),
      );
    }
    final documentCount = item.documentCount;
    if (documentCount != null) {
      labels.add(
        translate('agents.knowledge.documents')
            .replaceAll('{{count}}', '$documentCount'),
      );
    }
    if (labels.isEmpty) {
      return const SizedBox.shrink();
    }
    return Text(
      labels.join(' · '),
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: TextStyle(fontSize: 11, color: scheme.onSurfaceVariant),
    );
  }
}

class _SubscribeButton extends StatelessWidget {
  const _SubscribeButton({
    required this.subscribed,
    required this.busy,
    required this.translate,
    required this.onPressed,
  });

  final bool subscribed;
  final bool busy;
  final String Function(String key) translate;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final label = translate(
      subscribed ? 'agents.knowledge.subscribed' : 'agents.knowledge.subscribe',
    );
    return FilledButton(
      onPressed: busy ? null : onPressed,
      style: FilledButton.styleFrom(
        minimumSize: const Size(68, 40),
        padding: const EdgeInsets.symmetric(horizontal: 14),
        backgroundColor: subscribed ? scheme.surfaceContainerHighest : null,
        foregroundColor: subscribed ? scheme.onSurfaceVariant : null,
      ),
      child: Text(label, style: const TextStyle(fontSize: 12)),
    );
  }
}

class _KnowledgeLoadMoreTile extends StatelessWidget {
  const _KnowledgeLoadMoreTile({
    required this.label,
    required this.busy,
    required this.onPressed,
  });

  final String label;
  final bool busy;
  final Future<void> Function() onPressed;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: SdkworkAgentsFlutterTokens.spacingMd,
        vertical: SdkworkAgentsFlutterTokens.spacingSm,
      ),
      child: TextButton(
        onPressed: busy ? null : onPressed,
        child: busy
            ? const SizedBox(
                width: 18,
                height: 18,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            : Text(label),
      ),
    );
  }
}

/// Detail sheet for one knowledge listing.
///
/// Mirrors the subscription action so the sheet and the list cannot disagree
/// after a toggle; the authoritative result comes from the controller.
class _KnowledgeDetailSheet extends StatefulWidget {
  const _KnowledgeDetailSheet({
    required this.initialItem,
    required this.translate,
    required this.onToggleSubscription,
  });

  final AgentsKnowledgeCatalogItem initialItem;
  final String Function(String key) translate;
  final Future<AgentsKnowledgeCatalogItem?> Function(
    AgentsKnowledgeCatalogItem item,
  ) onToggleSubscription;

  @override
  State<_KnowledgeDetailSheet> createState() => _KnowledgeDetailSheetState();
}

class _KnowledgeDetailSheetState extends State<_KnowledgeDetailSheet> {
  late AgentsKnowledgeCatalogItem _item = widget.initialItem;
  var _busy = false;
  var _failed = false;

  Future<void> _toggle() async {
    setState(() {
      _busy = true;
      _failed = false;
    });
    final updated = await widget.onToggleSubscription(_item);
    if (!mounted) {
      return;
    }
    setState(() {
      _busy = false;
      if (updated != null) {
        _item = updated;
      } else {
        _failed = true;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final author = _item.author;
    return SdkworkAgentsDetailSheet(
      title: _item.title,
      semanticsLabel: widget.translate('agents.knowledge.detailTitle'),
      subtitle: author == null || author.isEmpty
          ? null
          : widget
              .translate('agents.knowledge.author')
              .replaceAll('{{author}}', author),
      closeTooltip: widget.translate('agents.knowledge.detailClose'),
      onClose: () => Navigator.of(context).pop(),
      footer: Row(
        children: <Widget>[
          _SubscribeButton(
            subscribed: _item.subscribed,
            busy: _busy,
            translate: widget.translate,
            onPressed: _toggle,
          ),
          const Spacer(),
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(widget.translate('agents.knowledge.detailClose')),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          SelectionArea(
            child: Text(
              _item.description,
              style: TextStyle(
                fontSize: 14,
                height: 1.5,
                color: scheme.onSurface,
              ),
            ),
          ),
          const SizedBox(height: SdkworkAgentsFlutterTokens.spacingMd),
          _KnowledgeCounts(item: _item, translate: widget.translate),
          if (_item.tags.isNotEmpty) ...<Widget>[
            const SizedBox(height: SdkworkAgentsFlutterTokens.spacingMd),
            Text(
              widget.translate('agents.knowledge.tagsLabel'),
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: scheme.onSurfaceVariant,
              ),
            ),
            const SizedBox(height: 6),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: <Widget>[
                for (final tag in _item.tags) Chip(label: Text(tag)),
              ],
            ),
          ],
          if (_failed) ...<Widget>[
            const SizedBox(height: SdkworkAgentsFlutterTokens.spacingSm),
            Text(
              widget.translate('agents.knowledge.subscribeFailed'),
              style: TextStyle(
                fontSize: 12,
                color: techBlueThemeColors(context).dangerText,
              ),
            ),
          ],
        ],
      ),
    );
  }
}
