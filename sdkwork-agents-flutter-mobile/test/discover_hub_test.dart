import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sdkwork_agents_flutter_mobile/app/discover_hub.dart';
import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';
import 'package:sdkwork_agents_flutter_mobile_connector/sdkwork_agents_flutter_mobile_connector.dart';
import 'package:sdkwork_agents_flutter_mobile_expert/sdkwork_agents_flutter_mobile_expert.dart';
import 'package:sdkwork_agents_flutter_mobile_knowledge/sdkwork_agents_flutter_mobile_knowledge.dart';
import 'package:sdkwork_agents_flutter_mobile_skill/sdkwork_agents_flutter_mobile_skill.dart';

/// Contract guard for the 发现 hub and the four discovery browse surfaces.
///
/// The hub is navigation composition only: it must declare exactly the five
/// contract entries and never render capability data. Each capability screen
/// must render its localized loading/empty/error/unavailable states from the
/// state object it is given instead of inventing rows.
void main() {
  Widget wrap(Widget child) {
    return MaterialApp(theme: buildTechBlueTheme(), home: child);
  }

  testWidgets('discover hub lists the five entries and reports the tap', (
    WidgetTester tester,
  ) async {
    final tapped = <String>[];
    await tester.pumpWidget(
      wrap(
        AgentsDiscoverHubScreen(
          translate: createSdkworkAgentsShellTranslator('zh-CN'),
          onOpenEntry: (AgentsDiscoverEntry entry) =>
              tapped.add(entry.routeName),
        ),
      ),
    );

    expect(agentsDiscoverEntries.length, 5);
    expect(
      agentsDiscoverGroups
          .map((AgentsDiscoverGroup group) => group.id)
          .toList(),
      <String>['inspiration', 'knowledge', 'capabilities'],
    );
    expect(find.text('知识库'), findsOneWidget);
    expect(find.text('专家'), findsOneWidget);
    expect(find.text('技能'), findsOneWidget);
    expect(find.text('连接器'), findsOneWidget);
    expect(find.text('灵感'), findsOneWidget);

    await tester.tap(find.text('专家'));
    expect(tapped, <String>['/discover/experts']);
  });

  testWidgets('knowledge browse renders the empty and unavailable states', (
    WidgetTester tester,
  ) async {
    final translate = createAgentsKnowledgeTranslator('en-US');
    final empty = initialAgentsKnowledgeState().copyWith(
      loading: false,
      items: const <AgentsKnowledgeCatalogItem>[],
    );
    await tester.pumpWidget(
      wrap(
        AgentsKnowledgeScreen(
          state: empty,
          items: const <AgentsKnowledgeCatalogItem>[],
          translate: translate,
          onQueryChanged: (_) {},
          onRefresh: () async {},
          onLoadMore: () async {},
          onToggleSubscription: (AgentsKnowledgeCatalogItem item) async => null,
        ),
      ),
    );
    expect(find.text(translate('agents.knowledge.empty')), findsOneWidget);

    final unavailable = empty.copyWith(unavailable: true);
    await tester.pumpWidget(
      wrap(
        AgentsKnowledgeScreen(
          state: unavailable,
          items: const <AgentsKnowledgeCatalogItem>[],
          translate: translate,
          onQueryChanged: (_) {},
          onRefresh: () async {},
          onLoadMore: () async {},
          onToggleSubscription: (AgentsKnowledgeCatalogItem item) async => null,
        ),
      ),
    );
    expect(
      find.text(translate('agents.knowledge.unavailableHint')),
      findsOneWidget,
    );
  });

  testWidgets('expert browse renders a division filter and a card', (
    WidgetTester tester,
  ) async {
    final translate = createAgentsExpertTranslator('en-US');
    final state = initialAgentsExpertState().copyWith(
      loading: false,
      divisions: const <AgentsExpertDivision>[
        AgentsExpertDivision(
          code: 'engineering',
          name: '工程',
          nameEn: 'Engineering',
          expertCount: 3,
        ),
      ],
      items: const <AgentsExpertCard>[
        AgentsExpertCard(
          slug: 'flutter-expert',
          agentId: 'agent.expert.flutter',
          name: 'Flutter 专家',
          nameEn: 'Flutter expert',
          description: 'Builds Flutter features',
          descriptionEn: 'Builds Flutter features',
          emoji: '🛠',
          divisionCode: 'engineering',
          tags: <String>['flutter'],
        ),
      ],
    );
    await tester.pumpWidget(
      wrap(
        AgentsExpertScreen(
          state: state,
          translate: translate,
          labelFor: (AgentsExpertCard card) => card.nameEn,
          descriptionFor: (AgentsExpertCard card) => card.descriptionEn,
          divisionLabelFor: (AgentsExpertDivision division) => division.nameEn,
          onQueryChanged: (_) {},
          onDivisionSelected: (_) {},
          onRefresh: () async {},
          onLoadMore: () async {},
          loadDetail: (String slug) async => throw UnimplementedError(),
          onStartChat: (_) {},
        ),
      ),
    );

    expect(find.text('All divisions'), findsOneWidget);
    expect(find.text('Engineering'), findsOneWidget);
    expect(find.text('Flutter expert'), findsOneWidget);
  });

  testWidgets('skill and connector browse render their empty states', (
    WidgetTester tester,
  ) async {
    final skillTranslate = createAgentsSkillTranslator('en-US');
    final skillState = initialAgentsSkillState().copyWith(loading: false);
    await tester.pumpWidget(
      wrap(
        AgentsSkillScreen(
          state: skillState,
          translate: skillTranslate,
          onQueryChanged: (_) {},
          onCategorySelected: (_) {},
          onRefresh: () async {},
          onLoadMore: () async {},
        ),
      ),
    );
    expect(find.text(skillTranslate('agents.skill.empty')), findsOneWidget);

    final connectorTranslate = createAgentsConnectorTranslator('en-US');
    final connectorState = initialAgentsConnectorState().copyWith(
      loading: false,
    );
    await tester.pumpWidget(
      wrap(
        AgentsConnectorScreen(
          state: connectorState,
          translate: connectorTranslate,
          onQueryChanged: (_) {},
          onCategorySelected: (_) {},
          onRefresh: () async {},
          onLoadMore: () async {},
          loadDetail: (String entryKey) async => throw UnimplementedError(),
        ),
      ),
    );
    expect(
      find.text(connectorTranslate('agents.connector.empty')),
      findsOneWidget,
    );
  });
}
