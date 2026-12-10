import 'package:flutter/material.dart';

import '../theme/tech_blue_theme.dart';
import 'mobile_app_bar.dart';
import 'screen_states.dart';
import 'unavailable_state.dart';

/// Domain-neutral list-tab scaffold for the Agents Flutter mobile root.
///
/// The library, automation, and projects tabs are the same screen shape: an app
/// bar, an optional search field, an optional notice banner, and a stateful
/// list. Keeping that shape here means the capability packages own only their
/// rows and their copy (`APP_FLUTTER_UI_SPEC.md` — shared widgets stay
/// payload-free). Rows are separated by tonal spacing, never by 1px dividers
/// (`specs/client-theme.spec.json`).
class SdkworkAgentsListTabScaffold extends StatelessWidget {
  const SdkworkAgentsListTabScaffold({
    super.key,
    required this.title,
    required this.status,
    required this.statusMessage,
    required this.itemCount,
    required this.itemBuilder,
    required this.emptyHeadline,
    this.emptyHint,
    this.emptyGlyph = '∞',
    this.header,
    this.searchHint,
    this.searchController,
    this.onSearchChanged,
    this.banner,
    this.bannerEmphasis = false,
    this.onRefresh,
    this.onRetry,
    this.retryLabel,
    this.unavailableHeadline,
    this.unavailableHint,
    this.unavailableRetryLabel,
    this.trailingActions = const <Widget>[],
    this.onLeadingPressed,
    this.leadingIcon,
    this.leadingTooltip,
  });

  final String title;
  final SdkworkAgentsScreenStatus status;

  /// Message rendered for the loading/empty/error states.
  final String statusMessage;

  final int itemCount;
  final IndexedWidgetBuilder itemBuilder;
  final String emptyHeadline;
  final String? emptyHint;
  final String emptyGlyph;

  /// Optional widget between the app bar and the search field, for example a
  /// scope selector.
  final Widget? header;

  final String? searchHint;
  final TextEditingController? searchController;
  final ValueChanged<String>? onSearchChanged;

  /// Optional notice above the list, for example the truncation notice.
  final String? banner;

  /// Renders [banner] with the warning treatment instead of the neutral one.
  final bool bannerEmphasis;

  final Future<void> Function()? onRefresh;
  final VoidCallback? onRetry;
  final String? retryLabel;

  /// Copy for [SdkworkAgentsScreenStatus.unavailable]; falls back to the empty
  /// state copy when omitted.
  final String? unavailableHeadline;
  final String? unavailableHint;
  final String? unavailableRetryLabel;

  final List<Widget> trailingActions;
  final VoidCallback? onLeadingPressed;
  final IconData? leadingIcon;
  final String? leadingTooltip;

  @override
  Widget build(BuildContext context) {
    final bannerText = banner;
    final search = searchHint;
    final headerWidget = header;
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final TechBlueThemeColors colors = techBlueThemeColors(context);
    final Widget list;
    switch (status) {
      case SdkworkAgentsScreenStatus.ready:
        list = ListView.separated(
          padding: const EdgeInsets.only(bottom: 24),
          itemCount: itemCount,
          separatorBuilder: (_, __) => const SizedBox(height: 4),
          itemBuilder: itemBuilder,
        );
        break;
      case SdkworkAgentsScreenStatus.loading:
        list = const Center(child: CircularProgressIndicator());
        break;
      case SdkworkAgentsScreenStatus.unavailable:
        list = SdkworkAgentsUnavailableState(
          headline: unavailableHeadline ?? emptyHeadline,
          hint: unavailableHint ?? emptyHint ?? '',
          retryLabel: unavailableRetryLabel ?? retryLabel ?? '',
          onRetry: onRetry,
        );
        break;
      case SdkworkAgentsScreenStatus.error:
        list = SdkworkAgentsEmptyState(
          headline: statusMessage,
          glyph: emptyGlyph,
          onRetry: onRetry,
          retryLabel: retryLabel,
        );
        break;
      case SdkworkAgentsScreenStatus.empty:
        list = SdkworkAgentsEmptyState(
          headline: emptyHeadline,
          hint: emptyHint,
          glyph: emptyGlyph,
          onRetry: onRetry,
          retryLabel: retryLabel,
        );
        break;
    }

    final body = Column(
      children: <Widget>[
        if (headerWidget != null) headerWidget,
        if (search != null && search.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(
              SdkworkAgentsFlutterTokens.spacingMd,
              SdkworkAgentsFlutterTokens.spacingMd,
              SdkworkAgentsFlutterTokens.spacingMd,
              0,
            ),
            child: TextField(
              controller: searchController,
              onChanged: onSearchChanged,
              textInputAction: TextInputAction.search,
              decoration: InputDecoration(
                hintText: search,
                prefixIcon: Icon(
                  Icons.search,
                  size: 18,
                  color: scheme.onSurfaceVariant,
                ),
              ),
            ),
          ),
        if (bannerText != null && bannerText.isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(
              SdkworkAgentsFlutterTokens.spacingMd,
              SdkworkAgentsFlutterTokens.spacingSm,
              SdkworkAgentsFlutterTokens.spacingMd,
              0,
            ),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(
                bannerText,
                style: TextStyle(
                  fontSize: 12,
                  color: bannerEmphasis
                      ? colors.warningText
                      : scheme.onSurfaceVariant,
                ),
              ),
            ),
          ),
        Expanded(child: list),
      ],
    );

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: Column(
        children: <Widget>[
          SdkworkAgentsMobileAppBar(
            title: title,
            leading: leadingIcon,
            leadingTooltip: leadingTooltip,
            onLeadingPressed: onLeadingPressed,
            actions: trailingActions,
          ),
          Expanded(
            child: onRefresh == null
                ? body
                : RefreshIndicator(onRefresh: onRefresh!, child: body),
          ),
        ],
      ),
    );
  }
}
