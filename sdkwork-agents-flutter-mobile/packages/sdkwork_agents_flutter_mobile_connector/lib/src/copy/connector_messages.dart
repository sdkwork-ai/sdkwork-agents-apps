/// Connector discovery copy for the Agents Flutter mobile root.
///
/// Placement note (`I18N_SPEC.md` section 6.1): authored Flutter fragments use
/// `.arb`/`.json` under `lib/src/i18n/<locale>/<domain>/<capability>/`. These
/// `const` maps are **code-level defaults** until the `gen_l10n` projection
/// replaces them. Keys mirror the PC, H5, and mini program roots verbatim.
library;

import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

const Map<String, Map<String, String>> agentsConnectorMessages =
    <String, Map<String, String>>{
  'en-US': <String, String>{
    'agents.connector.title': 'Connectors',
    'agents.connector.searchPlaceholder':
        'Search connectors, vendors, or capabilities',
    'agents.connector.allCategories': 'All',
    'agents.connector.loading': 'Loading connectors…',
    'agents.connector.empty': 'No connectors match your search.',
    'agents.connector.loadFailed': 'Connectors failed to load. Try again.',
    'agents.connector.unavailableHint':
        'This client has no connector catalog composed.',
    'agents.connector.categoriesFailed': 'Categories failed to load. Retry.',
    'agents.connector.retry': 'Retry',
    'agents.connector.loadMore': 'Load more',
    'agents.connector.detailTitle': 'Connector details',
    'agents.connector.detailClose': 'Close',
    'agents.connector.detailFailed': 'Connector details failed to load. Retry.',
    'agents.connector.openHint': 'View connector details',
    'agents.connector.featured': 'Featured',
    'agents.connector.vendor': 'By {{vendor}}',
    'agents.connector.servers': 'Server mounts',
    'agents.connector.prompts': '{{count}} guided prompts',
    'agents.connector.homepage': 'Homepage',
    'agents.connector.transport': 'Transport: {{transport}}',
    'agents.connector.tagsLabel': 'Tags',
  },
  'zh-CN': <String, String>{
    'agents.connector.title': '连接器',
    'agents.connector.searchPlaceholder': '搜索连接器、厂商或能力',
    'agents.connector.allCategories': '全部',
    'agents.connector.loading': '正在加载连接器目录…',
    'agents.connector.empty': '没有匹配的连接器。',
    'agents.connector.loadFailed': '连接器目录加载失败，请重试。',
    'agents.connector.unavailableHint': '当前客户端尚未接入连接器目录服务。',
    'agents.connector.categoriesFailed': '分类加载失败，请重试。',
    'agents.connector.retry': '重试',
    'agents.connector.loadMore': '加载更多',
    'agents.connector.detailTitle': '连接器详情',
    'agents.connector.detailClose': '关闭',
    'agents.connector.detailFailed': '连接器详情加载失败，请重试。',
    'agents.connector.openHint': '查看连接器详情',
    'agents.connector.featured': '精选',
    'agents.connector.vendor': '厂商：{{vendor}}',
    'agents.connector.servers': '服务挂载',
    'agents.connector.prompts': '{{count}} 个引导提示词',
    'agents.connector.homepage': '主页',
    'agents.connector.transport': '传输：{{transport}}',
    'agents.connector.tagsLabel': '标签',
  },
};

String translateAgentsConnectorMessage(String localeTag, String key) {
  final tag = resolveSdkworkAgentsLocaleTag(localeTag);
  final messages = agentsConnectorMessages[tag] ??
      agentsConnectorMessages[sdkworkAgentsDefaultLocaleTag]!;
  final value = messages[key];
  return value != null && value.isNotEmpty ? value : key;
}

String Function(String) createAgentsConnectorTranslator(String localeTag) {
  final tag = resolveSdkworkAgentsLocaleTag(localeTag);
  return (String key) => translateAgentsConnectorMessage(tag, key);
}
