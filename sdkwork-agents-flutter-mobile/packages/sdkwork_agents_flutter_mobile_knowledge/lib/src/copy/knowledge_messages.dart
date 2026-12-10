/// Knowledge discovery copy for the Agents Flutter mobile root.
///
/// Placement note (`I18N_SPEC.md` section 6.1): authored Flutter fragments use
/// `.arb`/`.json` under `lib/src/i18n/<locale>/<domain>/<capability>/`. These
/// `const` maps are **code-level defaults** until the `gen_l10n` projection
/// replaces them. Keys mirror the PC, H5, and mini program roots verbatim.
library;

import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

const Map<String, Map<String, String>> agentsKnowledgeMessages =
    <String, Map<String, String>>{
  'en-US': <String, String>{
    'agents.knowledge.title': 'Knowledge',
    'agents.knowledge.searchPlaceholder':
        'Search knowledge bases, topics, or authors',
    'agents.knowledge.loading': 'Loading knowledge bases…',
    'agents.knowledge.empty': 'No knowledge bases to browse yet.',
    'agents.knowledge.loadFailed': 'Knowledge bases failed to load. Try again.',
    'agents.knowledge.unavailableHint':
        'This client has no knowledge service composed.',
    'agents.knowledge.retry': 'Retry',
    'agents.knowledge.loadMore': 'Load more',
    'agents.knowledge.subscribe': 'Subscribe',
    'agents.knowledge.subscribed': 'Subscribed',
    'agents.knowledge.subscribeFailed': 'Subscription failed. Try again.',
    'agents.knowledge.subscribers': '{{count}} subscribers',
    'agents.knowledge.documents': '{{count}} documents',
    'agents.knowledge.author': 'By {{author}}',
    'agents.knowledge.detailTitle': 'Knowledge details',
    'agents.knowledge.detailClose': 'Close',
    'agents.knowledge.openHint': 'View knowledge details',
    'agents.knowledge.tagsLabel': 'Tags',
  },
  'zh-CN': <String, String>{
    'agents.knowledge.title': '知识库',
    'agents.knowledge.searchPlaceholder': '搜索知识库、主题或作者',
    'agents.knowledge.loading': '正在加载知识库…',
    'agents.knowledge.empty': '暂时没有可浏览的知识库。',
    'agents.knowledge.loadFailed': '知识库加载失败，请重试。',
    'agents.knowledge.unavailableHint': '当前客户端尚未接入知识库服务。',
    'agents.knowledge.retry': '重试',
    'agents.knowledge.loadMore': '加载更多',
    'agents.knowledge.subscribe': '订阅',
    'agents.knowledge.subscribed': '已订阅',
    'agents.knowledge.subscribeFailed': '订阅操作失败，请重试。',
    'agents.knowledge.subscribers': '{{count}} 人订阅',
    'agents.knowledge.documents': '{{count}} 篇文档',
    'agents.knowledge.author': '作者：{{author}}',
    'agents.knowledge.detailTitle': '知识库详情',
    'agents.knowledge.detailClose': '关闭',
    'agents.knowledge.openHint': '查看知识库详情',
    'agents.knowledge.tagsLabel': '标签',
  },
};

String translateAgentsKnowledgeMessage(String localeTag, String key) {
  final tag = resolveSdkworkAgentsLocaleTag(localeTag);
  final messages = agentsKnowledgeMessages[tag] ??
      agentsKnowledgeMessages[sdkworkAgentsDefaultLocaleTag]!;
  final value = messages[key];
  return value != null && value.isNotEmpty ? value : key;
}

String Function(String) createAgentsKnowledgeTranslator(String localeTag) {
  final tag = resolveSdkworkAgentsLocaleTag(localeTag);
  return (String key) => translateAgentsKnowledgeMessage(tag, key);
}
