import 'package:flutter/material.dart';

import '../theme/tech_blue_theme.dart';

/// Shared bottom-sheet frame for the discovery detail surfaces.
///
/// The four discovery capability screens all present a detail sheet with the
/// same chrome: a drag handle, a title, a close affordance, a scrollable body,
/// and an optional pinned footer for the primary action. Keeping the frame here
/// means each capability owns only its payload (`APP_FLUTTER_UI_SPEC.md`).
/// Flat by contract: no elevation, no border, scrim-only separation.
class SdkworkAgentsDetailSheet extends StatelessWidget {
  const SdkworkAgentsDetailSheet({
    super.key,
    required this.title,
    required this.closeTooltip,
    required this.onClose,
    required this.child,
    this.subtitle,
    this.footer,
    this.semanticsLabel,
  });

  final String title;
  final String? subtitle;
  final String closeTooltip;
  final VoidCallback onClose;
  final Widget child;

  /// Optional action pinned below the scrollable body.
  final Widget? footer;

  /// Optional localized label announced for the whole sheet.
  final String? semanticsLabel;

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final TechBlueThemeColors colors = techBlueThemeColors(context);
    final subtitleText = subtitle;
    final footerWidget = footer;
    final sheet = SafeArea(
      top: false,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * 0.8,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            const SizedBox(height: SdkworkAgentsFlutterTokens.spacingSm),
            Center(
              child: Container(
                width: 36,
                height: 4,
                decoration: BoxDecoration(
                  color: scheme.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(
                    SdkworkAgentsFlutterTokens.radiusPill,
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                SdkworkAgentsFlutterTokens.spacingMd,
                SdkworkAgentsFlutterTokens.spacingSm,
                0,
                0,
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Text(
                          title,
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w600,
                            color: scheme.onSurface,
                          ),
                        ),
                        if (subtitleText != null && subtitleText.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 2),
                            child: Text(
                              subtitleText,
                              style: TextStyle(
                                fontSize: 12,
                                color: scheme.onSurfaceVariant,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: onClose,
                    tooltip: closeTooltip,
                    icon:
                        Icon(Icons.close, size: 20, color: colors.iconDefault),
                    style: IconButton.styleFrom(
                      backgroundColor: scheme.surfaceContainer,
                      minimumSize: const Size(48, 48),
                      padding: EdgeInsets.zero,
                    ),
                  ),
                  const SizedBox(width: SdkworkAgentsFlutterTokens.spacingSm),
                ],
              ),
            ),
            const SizedBox(height: SdkworkAgentsFlutterTokens.spacingSm),
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(
                  SdkworkAgentsFlutterTokens.spacingMd,
                  0,
                  SdkworkAgentsFlutterTokens.spacingMd,
                  SdkworkAgentsFlutterTokens.spacingMd,
                ),
                child: child,
              ),
            ),
            if (footerWidget != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  SdkworkAgentsFlutterTokens.spacingMd,
                  0,
                  SdkworkAgentsFlutterTokens.spacingMd,
                  SdkworkAgentsFlutterTokens.spacingMd,
                ),
                child: footerWidget,
              ),
          ],
        ),
      ),
    );
    final label = semanticsLabel;
    if (label == null || label.isEmpty) {
      return sheet;
    }
    return Semantics(container: true, label: label, child: sheet);
  }
}
