import 'package:flutter/material.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

import '../models/expert_models.dart';
import '../state/expert_state.dart';

/// Route-level expert discovery screen (`app.agents.expert.browse`).
///
/// Reads the Agents expert catalog and offers a direct hand-off into the
/// existing conversation route by `agentId`. The screen renders copy and rows
/// only; state, debounce and transport live in the controller.
class AgentsExpertScreen extends StatelessWidget {
  const AgentsExpertScreen({
    super.key,
    required this.state,
    required this.translate,
    required this.labelFor,
    required this.descriptionFor,
    required this.divisionLabelFor,
    required this.onQueryChanged,
    required this.onDivisionSelected,
    required this.onRefresh,
    required this.onLoadMore,
    required this.loadDetail,
    required this.onStartChat,
    this.searchController,
    this.onNavigateBack,
    this.backTooltip,
    this.trailingActions = const <Widget>[],
  });

  final AgentsExpertState state;
  final String Function(String key) translate;
  final String Function(AgentsExpertCard card) labelFor;
  final String Function(AgentsExpertCard card) descriptionFor;
  final String Function(AgentsExpertDivision division) divisionLabelFor;
  final ValueChanged<String> onQueryChanged;
  final ValueChanged<String?> onDivisionSelected;
  final Future<void> Function() onRefresh;
  final Future<void> Function() onLoadMore;

  /// Resolves the authoritative persona for one expert slug.
  final Future<AgentsExpertDetail> Function(String slug) loadDetail;

  /// Starts a conversation with the resolved expert agent.
  final void Function(AgentsExpertCard card) onStartChat;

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
        label: translate('agents.expert.allDivisions'),
      ),
      for (final division in state.divisions)
        SdkworkAgentsFilterOption(
          id: division.code,
          label: divisionLabelFor(division),
          hint: translate('agents.expert.expertCount')
              .replaceAll('{{count}}', '${division.expertCount}'),
        ),
    ];
    final hasMore = state.hasMore && status == SdkworkAgentsScreenStatus.ready;
    final banner = state.divisionsFailed
        ? translate('agents.expert.divisionsFailed')
        : null;
    return SdkworkAgentsListTabScaffold(
      title: translate('agents.expert.title'),
      status: status,
      statusMessage: state.errorMessage.isNotEmpty
          ? state.errorMessage
          : translate('agents.expert.loading'),
      itemCount: state.items.length + (hasMore ? 1 : 0),
      emptyHeadline: translate('agents.expert.empty'),
      emptyGlyph: '✦',
      header: options.length <= 1
          ? null
          : SdkworkAgentsFilterChipRow(
              options: options,
              selectedId: state.activeDivisionCode ?? '',
              onSelected: (String id) =>
                  onDivisionSelected(id.isEmpty ? null : id),
            ),
      searchHint: translate('agents.expert.searchPlaceholder'),
      searchController: searchController,
      onSearchChanged: onQueryChanged,
      banner: banner,
      unavailableHeadline: translate('agents.expert.title'),
      unavailableHint: translate('agents.expert.unavailableHint'),
      unavailableRetryLabel: translate('agents.expert.retry'),
      onRefresh: onRefresh,
      onRetry: onRefresh,
      retryLabel: translate('agents.expert.retry'),
      onLeadingPressed: onNavigateBack,
      leadingIcon: onNavigateBack == null ? null : Icons.arrow_back,
      leadingTooltip: backTooltip,
      trailingActions: trailingActions,
      itemBuilder: (BuildContext context, int index) {
        if (index >= state.items.length) {
          return _ExpertLoadMoreTile(
            label: translate('agents.expert.loadMore'),
            busy: state.loadingMore,
            onPressed: onLoadMore,
          );
        }
        final card = state.items[index];
        return _ExpertCardTile(
          card: card,
          title: labelFor(card),
          description: descriptionFor(card),
          openHint: translate('agents.expert.openHint'),
          onTap: () => _openDetail(context, card),
        );
      },
    );
  }

  void _openDetail(BuildContext context, AgentsExpertCard card) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (BuildContext sheetContext) => _ExpertDetailSheet(
        card: card,
        title: labelFor(card),
        description: descriptionFor(card),
        translate: translate,
        loadDetail: loadDetail,
        onStartChat: () {
          Navigator.of(sheetContext).pop();
          onStartChat(card);
        },
      ),
    );
  }
}

class _ExpertCardTile extends StatelessWidget {
  const _ExpertCardTile({
    required this.card,
    required this.title,
    required this.description,
    required this.openHint,
    required this.onTap,
  });

  final AgentsExpertCard card;
  final String title;
  final String description;
  final String openHint;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final emoji = card.emoji;
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: SdkworkAgentsFlutterTokens.spacingMd,
        vertical: 4,
      ),
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: Semantics(
          button: true,
          label: '$openHint: $title',
          child: InkWell(
            onTap: onTap,
            child: Padding(
              padding:
                  const EdgeInsets.all(SdkworkAgentsFlutterTokens.spacingMd),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Container(
                    width: 40,
                    height: 40,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: scheme.surfaceContainer,
                      shape: BoxShape.circle,
                    ),
                    child: Text(
                      emoji.isEmpty ? '✦' : emoji,
                      style: const TextStyle(fontSize: 20),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Text(
                          title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: scheme.onSurface,
                          ),
                        ),
                        if (description.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text(
                              description,
                              maxLines: 3,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 12,
                                height: 1.4,
                                color: scheme.onSurfaceVariant,
                              ),
                            ),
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
                  Icon(
                    Icons.chevron_right,
                    size: 20,
                    color: scheme.onSurfaceVariant,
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

class _ExpertLoadMoreTile extends StatelessWidget {
  const _ExpertLoadMoreTile({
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

/// Detail sheet for one expert: description, tags, and the published persona.
class _ExpertDetailSheet extends StatefulWidget {
  const _ExpertDetailSheet({
    required this.card,
    required this.title,
    required this.description,
    required this.translate,
    required this.loadDetail,
    required this.onStartChat,
  });

  final AgentsExpertCard card;
  final String title;
  final String description;
  final String Function(String key) translate;
  final Future<AgentsExpertDetail> Function(String slug) loadDetail;
  final VoidCallback onStartChat;

  @override
  State<_ExpertDetailSheet> createState() => _ExpertDetailSheetState();
}

class _ExpertDetailSheetState extends State<_ExpertDetailSheet> {
  late Future<AgentsExpertDetail> _detail = widget.loadDetail(widget.card.slug);

  void _retry() {
    setState(() {
      _detail = widget.loadDetail(widget.card.slug);
    });
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final TechBlueThemeColors colors = techBlueThemeColors(context);
    return SdkworkAgentsDetailSheet(
      title: widget.title,
      semanticsLabel: widget.translate('agents.expert.detailTitle'),
      closeTooltip: widget.translate('agents.expert.detailClose'),
      onClose: () => Navigator.of(context).pop(),
      footer: FilledButton(
        onPressed: widget.onStartChat,
        style: FilledButton.styleFrom(minimumSize: const Size(120, 48)),
        child: Text(widget.translate('agents.expert.startChat')),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          if (widget.description.isNotEmpty)
            SelectionArea(
              child: Text(
                widget.description,
                style: TextStyle(
                  fontSize: 14,
                  height: 1.5,
                  color: scheme.onSurface,
                ),
              ),
            ),
          if (widget.card.tags.isNotEmpty) ...<Widget>[
            const SizedBox(height: SdkworkAgentsFlutterTokens.spacingMd),
            Text(
              widget.translate('agents.expert.tagsLabel'),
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
          const SizedBox(height: SdkworkAgentsFlutterTokens.spacingLg),
          Row(
            children: <Widget>[
              Text(
                widget.translate('agents.expert.persona'),
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: scheme.onSurface,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          FutureBuilder<AgentsExpertDetail>(
            future: _detail,
            builder: (
              BuildContext context,
              AsyncSnapshot<AgentsExpertDetail> snapshot,
            ) {
              if (snapshot.connectionState != ConnectionState.done) {
                return Row(
                  children: <Widget>[
                    const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      widget.translate('agents.expert.personaLoading'),
                      style: TextStyle(
                        fontSize: 12,
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                );
              }
              if (snapshot.hasError) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(
                      widget.translate('agents.expert.personaFailed'),
                      style: TextStyle(fontSize: 12, color: colors.dangerText),
                    ),
                    TextButton(
                      onPressed: _retry,
                      child: Text(widget.translate('agents.expert.retry')),
                    ),
                  ],
                );
              }
              final persona = snapshot.data?.persona ?? '';
              if (persona.isEmpty) {
                return Text(
                  widget.translate('agents.expert.personaLoading'),
                  style: TextStyle(
                    fontSize: 12,
                    color: scheme.onSurfaceVariant,
                  ),
                );
              }
              return SelectionArea(
                child: Text(
                  persona,
                  maxLines: 14,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 13,
                    height: 1.5,
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}
