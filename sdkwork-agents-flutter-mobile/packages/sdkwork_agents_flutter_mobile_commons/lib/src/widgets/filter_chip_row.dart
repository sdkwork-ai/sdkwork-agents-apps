import 'package:flutter/material.dart';

import '../theme/tech_blue_theme.dart';

/// One selectable filter in a [SdkworkAgentsFilterChipRow].
class SdkworkAgentsFilterOption {
  const SdkworkAgentsFilterOption({
    required this.id,
    required this.label,
    this.hint,
  });

  /// Stable option id (`''` is the "all" option by convention).
  final String id;

  /// Localized label supplied by the capability package.
  final String label;

  /// Optional localized hint announced with the chip (for example a count).
  final String? hint;
}

/// Horizontally scrolling single-select filter chips.
///
/// The four discovery capability screens share one filter affordance: a row of
/// chips where exactly one option is active. Selection state is exposed as
/// `selected` on each [ChoiceChip], so assistive technology announces it without
/// color being the only signal (`APP_FLUTTER_UI_SPEC.md`).
class SdkworkAgentsFilterChipRow extends StatelessWidget {
  const SdkworkAgentsFilterChipRow({
    super.key,
    required this.options,
    required this.selectedId,
    required this.onSelected,
    this.semanticsLabel,
  });

  final List<SdkworkAgentsFilterOption> options;
  final String selectedId;
  final ValueChanged<String> onSelected;

  /// Optional group label, announced before the chips.
  final String? semanticsLabel;

  @override
  Widget build(BuildContext context) {
    final ColorScheme scheme = Theme.of(context).colorScheme;
    final label = semanticsLabel;
    final row = SizedBox(
      height: 48,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(
          horizontal: SdkworkAgentsFlutterTokens.spacingMd,
        ),
        itemCount: options.length,
        separatorBuilder: (_, __) =>
            const SizedBox(width: SdkworkAgentsFlutterTokens.spacingSm),
        itemBuilder: (BuildContext context, int index) {
          final option = options[index];
          final selected = option.id == selectedId;
          final Widget chip = ChoiceChip(
            label: Text(option.label),
            selected: selected,
            showCheckmark: false,
            labelStyle: TextStyle(
              fontSize: 12,
              fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
              color: selected
                  ? (Theme.of(context).brightness == Brightness.dark
                      ? scheme.onSurface
                      : scheme.primary)
                  : scheme.onSurfaceVariant,
            ),
            onSelected: (_) {
              if (!selected) {
                onSelected(option.id);
              }
            },
          );
          final hint = option.hint;
          return Center(
            child: hint == null || hint.isEmpty
                ? chip
                : Tooltip(message: hint, child: chip),
          );
        },
      ),
    );
    if (label == null || label.isEmpty) {
      return row;
    }
    return Semantics(container: true, label: label, child: row);
  }
}
