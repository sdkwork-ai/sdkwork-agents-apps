import 'package:flutter/material.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

import '../models/skill_models.dart';
import '../state/skill_state.dart';

/// Route-level skill discovery screen (`app.agents.skill.browse`).
///
/// Read-only: the skills marketplace surface has no install action.
class AgentsSkillScreen extends StatelessWidget {
  const AgentsSkillScreen({
    super.key,
    required this.state,
    required this.translate,
    required this.onQueryChanged,
    required this.onCategorySelected,
    required this.onRefresh,
    required this.onLoadMore,
    this.searchController,
    this.onNavigateBack,
    this.backTooltip,
    this.trailingActions = const <Widget>[],
  });

  final AgentsSkillState state;
  final String Function(String key) translate;
  final ValueChanged<String> onQueryChanged;
  final ValueChanged<String?> onCategorySelected;
  final Future<void> Function() onRefresh;
  final Future<void> Function() onLoadMore;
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
        label: translate('agents.skill.allCategories'),
      ),
      for (final category in state.categories)
        SdkworkAgentsFilterOption(id: category.code, label: category.name),
    ];
    final hasMore = state.hasMore && status == SdkworkAgentsScreenStatus.ready;
    final banner = state.categoriesFailed
        ? translate('agents.skill.categoriesFailed')
        : null;
    return SdkworkAgentsListTabScaffold(
      title: translate('agents.skill.title'),
      status: status,
      statusMessage: state.errorMessage.isNotEmpty
          ? state.errorMessage
          : translate('agents.skill.loading'),
      itemCount: state.items.length + (hasMore ? 1 : 0),
      emptyHeadline: translate('agents.skill.empty'),
      emptyGlyph: '◈',
      header: options.length <= 1
          ? null
          : SdkworkAgentsFilterChipRow(
              options: options,
              selectedId: state.activeCategoryCode ?? '',
              onSelected: (String id) =>
                  onCategorySelected(id.isEmpty ? null : id),
            ),
      searchHint: translate('agents.skill.searchPlaceholder'),
      searchController: searchController,
      onSearchChanged: onQueryChanged,
      banner: banner,
      unavailableHeadline: translate('agents.skill.title'),
      unavailableHint: translate('agents.skill.unavailableHint'),
      unavailableRetryLabel: translate('agents.skill.retry'),
      onRefresh: onRefresh,
      onRetry: onRefresh,
      retryLabel: translate('agents.skill.retry'),
      onLeadingPressed: onNavigateBack,
      leadingIcon: onNavigateBack == null ? null : Icons.arrow_back,
      leadingTooltip: backTooltip,
      trailingActions: trailingActions,
      itemBuilder: (BuildContext context, int index) {
        if (index >= state.items.length) {
          return _SkillLoadMoreTile(
            label: translate('agents.skill.loadMore'),
            busy: state.loadingMore,
            onPressed: onLoadMore,
          );
        }
        final card = state.items[index];
        return _SkillCardTile(
          card: card,
          translate: translate,
          onTap: () => _openDetail(context, card),
        );
      },
    );
  }

  void _openDetail(BuildContext context, AgentsSkillCard card) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (BuildContext sheetContext) => _SkillDetailSheet(
        card: card,
        translate: translate,
      ),
    );
  }
}

class _SkillCardTile extends StatelessWidget {
  const _SkillCardTile({
    required this.card,
    required this.translate,
    required this.onTap,
  });

  final AgentsSkillCard card;
  final String Function(String key) translate;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final installCount = card.installCount;
    final version = card.version;
    final meta = <String>[
      if (installCount != null)
        translate('agents.skill.installCount')
            .replaceAll('{{count}}', '$installCount'),
      if (version != null && version.isNotEmpty)
        translate('agents.skill.version').replaceAll('{{version}}', version),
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
          label: '${translate('agents.skill.openHint')}: ${card.name}',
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
                          color: scheme.primaryContainer,
                          borderRadius: BorderRadius.circular(
                            SdkworkAgentsFlutterTokens.radiusMd,
                          ),
                        ),
                        child: Icon(
                          Icons.extension_outlined,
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
                              card.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w600,
                                color: scheme.onSurface,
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
                  if (meta.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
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

class _SkillLoadMoreTile extends StatelessWidget {
  const _SkillLoadMoreTile({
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

class _SkillDetailSheet extends StatelessWidget {
  const _SkillDetailSheet({required this.card, required this.translate});

  final AgentsSkillCard card;
  final String Function(String key) translate;

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final installCount = card.installCount;
    final version = card.version;
    return SdkworkAgentsDetailSheet(
      title: card.name,
      semanticsLabel: translate('agents.skill.detailTitle'),
      subtitle: card.skillKey.isEmpty ? null : card.skillKey,
      closeTooltip: translate('agents.skill.detailClose'),
      onClose: () => Navigator.of(context).pop(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          if (card.summary.isNotEmpty)
            SelectionArea(
              child: Text(
                card.summary,
                style: TextStyle(
                  fontSize: 14,
                  height: 1.5,
                  color: scheme.onSurface,
                ),
              ),
            ),
          if (installCount != null) ...<Widget>[
            const SizedBox(height: SdkworkAgentsFlutterTokens.spacingSm),
            Text(
              translate('agents.skill.installCount')
                  .replaceAll('{{count}}', '$installCount'),
              style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
            ),
          ],
          if (version != null && version.isNotEmpty) ...<Widget>[
            const SizedBox(height: 2),
            Text(
              translate('agents.skill.version')
                  .replaceAll('{{version}}', version),
              style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
            ),
          ],
          if (card.tags.isNotEmpty) ...<Widget>[
            const SizedBox(height: SdkworkAgentsFlutterTokens.spacingMd),
            Text(
              translate('agents.skill.tagsLabel'),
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
                for (final tag in card.tags) Chip(label: Text(tag)),
              ],
            ),
          ],
          const SizedBox(height: SdkworkAgentsFlutterTokens.spacingMd),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: Text(translate('agents.skill.detailClose')),
            ),
          ),
        ],
      ),
    );
  }
}
