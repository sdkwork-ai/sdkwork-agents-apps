import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';
import 'package:sdkwork_agents_flutter_mobile_shell/sdkwork_agents_flutter_mobile_shell.dart';

void main() {
  test('every contract tab maps to an outline/filled glyph pair', () {
    for (final tab in agentsMobileTabs) {
      final outline = resolveAgentsMobileTabIcon(tab.glyph, active: false);
      final filled = resolveAgentsMobileTabIcon(tab.glyph, active: true);
      expect(
        outline.codePoint,
        isNot(filled.codePoint),
        reason: '${tab.tab} must not reuse one glyph for both states',
      );
    }
  });

  testWidgets('shell frame renders the five contract tabs', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: SdkworkAgentsAppShellFrame(
          tabs: agentsMobileTabs,
          destinations: const <Widget>[
            Center(child: Text('chat')),
            Center(child: Text('agents')),
            Center(child: Text('creative')),
            Center(child: Text('discover')),
            Center(child: Text('profile')),
          ],
          currentIndex: 0,
          onSelectTab: (_) {},
          translate: createSdkworkAgentsShellTranslator('en-US'),
        ),
      ),
    );

    expect(find.text('Chat'), findsOneWidget);
    expect(find.text('Agent'), findsOneWidget);
    expect(find.text('Create'), findsOneWidget);
    expect(find.text('Discover'), findsOneWidget);
    expect(find.text('Profile'), findsOneWidget);
    expect(find.text('chat'), findsOneWidget);
  });

  testWidgets('shell frame reports the selected destination', (
    WidgetTester tester,
  ) async {
    var selected = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: StatefulBuilder(
          builder: (BuildContext context, StateSetter setState) {
            return SdkworkAgentsAppShellFrame(
              tabs: agentsMobileTabs,
              destinations: const <Widget>[
                Center(child: Text('chat')),
                Center(child: Text('agents')),
                Center(child: Text('creative')),
                Center(child: Text('discover')),
                Center(child: Text('profile')),
              ],
              currentIndex: selected,
              onSelectTab: (int index) => setState(() => selected = index),
              translate: createSdkworkAgentsShellTranslator('en-US'),
            );
          },
        ),
      ),
    );

    await tester.tap(find.text('Discover'));
    await tester.pumpAndSettle();
    expect(selected, 3);
    expect(find.text('discover'), findsOneWidget);
  });
}
