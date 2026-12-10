import 'package:flutter/material.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

import '../models/connector_models.dart';
import '../state/connector_state.dart';

/// Route-level connector discovery screen (`app.agents.connector.browse`).
///
/// Read-only: the connector catalog surface has no install action in this
/// milestone (`specs/discovery-capabilities.spec.json` declares no actions for
/// the connector capability).
class AgentsConnectorScreen extends StatelessWidget {
  const AgentsConnectorScreen({
    super.key,
    required this.state,
    required this.translate,
    required this.onQueryChanged,
    required this.onCategorySelected,
    required this.onRefresh,
    required this.onLoadMore,
    required this.loadDetail,
    this.searchController,
    this.onNavigateBack,
    this.backTooltip,
    this.trailingActions = const <Widget>[],
  });

  final AgentsConnectorState state;
  final String Function(String key) translate;
  final ValueChanged<String> onQueryChanged;
  final ValueChanged<String?> onCategorySelected;
  final Future<void> Function() onRefresh;
  final Future<void> Function() onLoadMore;

  /// Resolves the authoritative catalog entry for one `entryKey`.
  final Future<AgentsConnectorDetail> Function(String entryKey) loadDetail;

  final TextEditingController? searchController;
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
        state.items.length,
        state.loading,
        state.errorMessage,
      );
    }
    final options = <SdkworkAgentsFilterOption>[
      SdkworkAgentsFilterOption(
        id: '',
        label: translate('agents.connector.allCategories'),
      ),
      for (final category in state.categories)
        SdkworkAgentsFilterOption(id: category.code, label: category.name),
    ];
    final hasMore = state.hasMore && status == SdkworkAgentsScreenStatus.ready;
    final banner = state.categoriesFailed
        ? translate('agents.connector.categoriesFailed')
        : null;
    return SdkworkAgentsListTabScaffold(
      title: translate('agents.connector.title'),
      status: status,
      statusMessage: state.errorMessage.isNotEmpty
          ? state.errorMessage
          : translate('agents.connector.loading'),
      itemCount: state.items.length + (hasMore ? 1 : 0),
      emptyHeadline: translate('agents.connector.empty'),
      emptyGlyph: '⛓',
      header: options.length <= 1
          ? null
          : SdkworkAgentsFilterChipRow(
              options: options,
              selectedId: state.activeCategoryCode ?? '',
              onSelected: (String id) =>
                  onCategorySelected(id.isEmpty ? null : id),
            ),
      searchHint: translate('agents.connector.searchPlaceholder'),
      searchController: searchController,
      onSearchChanged: onQueryChanged,
      banner: banner,
      unavailableHeadline: translate('agents.connector.title'),
      unavailableHint: translate('agents.connector.unavailableHint'),
      unavailableRetryLabel: translate('agents.connector.retry'),
      onRefresh: onRefresh,
      onRetry: onRefresh,
      retryLabel: translate('agents.connector.retry'),
      onLeadingPressed: onNavigateBack,
      leadingIcon: onNavigateBack == null ? null : Icons.arrow_back,
      leadingTooltip: backTooltip,
      trailingActions: trailingActions,
      itemBuilder: (BuildContext context, int index) {
        if (index >= state.items.length) {
          return _ConnectorLoadMoreTile(
            label: translate('agents.connector.loadMore'),
            busy: state.loadingMore,
            onPressed: onLoadMore,
          );
        }
        final card = state.items[index];
        return _ConnectorCardTile(
          card: card,
          translate: translate,
          onTap: () => _openDetail(context, card),
        );
      },
    );
  }

  void _openDetail(BuildContext context, AgentsConnectorCard card) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (BuildContext sheetContext) => _ConnectorDetailSheet(
        card: card,
        translate: translate,
        loadDetail: loadDetail,
      ),
    );
  }
}

class _ConnectorCardTile extends StatelessWidget {
  const _ConnectorCardTile({
    required this.card,
    required this.translate,
    required this.onTap,
  });

  final AgentsConnectorCard card;
  final String Function(String key) translate;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final vendor = card.vendor;
    final transport = card.transport;
    final meta = <String>[
      if (vendor != null && vendor.isNotEmpty)
        translate('agents.connector.vendor').replaceAll('{{vendor}}', vendor),
      if (transport != null && transport.isNotEmpty)
        translate('agents.connector.transport')
            .replaceAll('{{transport}}', transport),
    ];
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: SdkworkAgentsFlutterTokens.spacingMd,
        vertical: 4,
      ),
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: Semantics(
          button: true,
          label: '${translate('agents.connector.openHint')}: ${card.name}',
          child: InkWell(
            onTap: onTap,
            child: Padding(
              padding:
                  const EdgeInsets.all(SdkworkAgentsFlutterTokens.spacingMd),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Container(
                        width: 40,
                        height: 40,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: scheme.surfaceContainer,
                          borderRadius: BorderRadius.circular(
                            SdkworkAgentsFlutterTokens.radiusMd,
                          ),
                        ),
                        child: Icon(
                          Icons.hub_outlined,
                          size: 20,
                          color: scheme.primary,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Row(
                              children: <Widget>[
                                Flexible(
                                  child: Text(
                                    card.name,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 15,
                                      fontWeight: FontWeight.w600,
                                      color: scheme.onSurface,
                                    ),
                                  ),
                                ),
                                if (card.featured) ...<Widget>[
                                  const SizedBox(width: 6),
                                  Chip(
                                    label: Text(
                                      translate('agents.connector.featured'),
                                    ),
                                    visualDensity: VisualDensity.compact,
                                  ),
                                ],
                              ],
                            ),
                            if (meta.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 2),
                                child: Text(
                                  meta.join(' · '),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: scheme.onSurfaceVariant,
                                  ),
                                ),
                              ),
                            if (card.summary.isNotEmpty)
                              Padding(
                                padding: const EdgeInsets.only(top: 4),
                                child: Text(
                                  card.summary,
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
                      Icon(
                        Icons.chevron_right,
                        size: 20,
                        color: scheme.onSurfaceVariant,
                      ),
                    ],
                  ),
                  if (card.tags.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Wrap(
                        spacing: 6,
                        runSpacing: 4,
                        children: <Widget>[
                          for (final tag in card.tags.take(4))
                            Chip(label: Text(tag)),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ConnectorLoadMoreTile extends StatelessWidget {
  const _ConnectorLoadMoreTile({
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

/// Detail sheet for one connector catalog entry.
class _ConnectorDetailSheet extends StatefulWidget {
  const _ConnectorDetailSheet({
    required this.card,
    required this.translate,
    required this.loadDetail,
  });

  final AgentsConnectorCard card;
  final String Function(String key) translate;
  final Future<AgentsConnectorDetail> Function(String entryKey) loadDetail;

  @override
  State<_ConnectorDetailSheet> createState() => _ConnectorDetailSheetState();
}

class _ConnectorDetailSheetState extends State<_ConnectorDetailSheet> {
  late Future<AgentsConnectorDetail> _detail =
      widget.loadDetail(widget.card.entryKey);

  void _retry() {
    setState(() {
      _detail = widget.loadDetail(widget.card.entryKey);
    });
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final colors = techBlueThemeColors(context);
    final vendor = widget.card.vendor;
    return SdkworkAgentsDetailSheet(
      title: widget.card.name,
      semanticsLabel: widget.translate('agents.connector.detailTitle'),
      subtitle: vendor == null || vendor.isEmpty
          ? null
          : widget
              .translate('agents.connector.vendor')
              .replaceAll('{{vendor}}', vendor),
      closeTooltip: widget.translate('agents.connector.detailClose'),
      onClose: () => Navigator.of(context).pop(),
      child: FutureBuilder<AgentsConnectorDetail>(
        future: _detail,
        builder: (
          BuildContext context,
          AsyncSnapshot<AgentsConnectorDetail> snapshot,
        ) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const Center(
              child: Padding(
                padding: EdgeInsets.all(SdkworkAgentsFlutterTokens.spacingLg),
                child: CircularProgressIndicator(),
              ),
            );
          }
          if (snapshot.hasError) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(
                  widget.translate('agents.connector.detailFailed'),
                  style: TextStyle(fontSize: 12, color: colors.dangerText),
                ),
                TextButton(
                  onPressed: _retry,
                  child: Text(widget.translate('agents.connector.retry')),
                ),
              ],
            );
          }
          final detail = snapshot.data;
          if (detail == null) {
            return Text(
              widget.translate('agents.connector.detailFailed'),
              style: TextStyle(fontSize: 12, color: colors.dangerText),
            );
          }
          final description = detail.description;
          final homepage = detail.homepage;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              if (description != null && description.isNotEmpty) ...<Widget>[
                SelectionArea(
                  child: Text(
                    description,
                    style: TextStyle(
                      fontSize: 14,
                      height: 1.5,
                      color: scheme.onSurface,
                    ),
                  ),
                ),
                const SizedBox(height: SdkworkAgentsFlutterTokens.spacingMd),
              ],
              Text(
                widget
                    .translate('agents.connector.prompts')
                    .replaceAll('{{count}}', '${detail.promptCount}'),
                style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
              ),
              if (homepage != null && homepage.isNotEmpty) ...<Widget>[
                const SizedBox(height: 6),
                Text(
                  '${widget.translate('agents.connector.homepage')}: $homepage',
                  style: TextStyle(
                    fontSize: 12,
                    color: scheme.primary,
                  ),
                ),
              ],
              if (detail.servers.isNotEmpty) ...<Widget>[
                const SizedBox(height: SdkworkAgentsFlutterTokens.spacingMd),
                Text(
                  widget.translate('agents.connector.servers'),
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 6),
                for (final server in detail.servers)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Expanded(
                          child: Text(
                            server.serverName,
                            style: TextStyle(
                              fontSize: 13,
                              color: scheme.onSurface,
                            ),
                          ),
                        ),
                        Text(
                          widget
                              .translate('agents.connector.transport')
                              .replaceAll('{{transport}}', server.transport),
                          style: TextStyle(
                            fontSize: 11,
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
              if (widget.card.tags.isNotEmpty) ...<Widget>[
                const SizedBox(height: SdkworkAgentsFlutterTokens.spacingMd),
                Text(
                  widget.translate('agents.connector.tagsLabel'),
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
                    for (final tag in widget.card.tags) Chip(label: Text(tag)),
                  ],
                ),
              ],
              const SizedBox(height: SdkworkAgentsFlutterTokens.spacingMd),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: Text(
                    widget.translate('agents.connector.detailClose'),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
