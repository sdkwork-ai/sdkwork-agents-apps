/// Expert discovery copy for the Agents Flutter mobile root.
///
/// Placement note (`I18N_SPEC.md` section 6.1): authored Flutter fragments use
/// `.arb`/`.json` under `lib/src/i18n/<locale>/<domain>/<capability>/`. These
/// `const` maps are **code-level defaults** until the `gen_l10n` projection
/// replaces them. Keys mirror the PC, H5, and mini program roots verbatim.
library;

import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

const Map<String, Map<String, String>> agentsExpertMessages =
    <String, Map<String, String>>{
  'en-US': <String, String>{
    'agents.expert.title': 'Experts',
    'agents.expert.searchPlaceholder': 'Search experts, divisions, or skills',
    'agents.expert.allDivisions': 'All divisions',
    'agents.expert.loading': 'Loading experts…',
    'agents.expert.empty': 'No experts match your search.',
    'agents.expert.loadFailed': 'Experts failed to load. Try again.',
    'agents.expert.divisionsFailed': 'Divisions failed to load. Retry.',
    'agents.expert.unavailableHint':
        'This client has no expert catalog composed.',
    'agents.expert.retry': 'Retry',
    'agents.expert.loadMore': 'Load more',
    'agents.expert.detailTitle': 'Expert details',
    'agents.expert.detailClose': 'Close',
    'agents.expert.openHint': 'View expert details',
    'agents.expert.startChat': 'Start chat',
    'agents.expert.persona': 'Expert persona',
    'agents.expert.personaLoading': 'Loading expert persona…',
    'agents.expert.personaFailed': 'The expert persona failed to load. Retry.',
    'agents.expert.expertCount': '{{count}} experts',
    'agents.expert.tagsLabel': 'Tags',
  },
  'zh-CN': <String, String>{
    'agents.expert.title': '专家',
    'agents.expert.searchPlaceholder': '搜索专家、分部或能力',
    'agents.expert.allDivisions': '全部分部',
    'agents.expert.loading': '正在加载专家目录…',
    'agents.expert.empty': '没有匹配的专家。',
    'agents.expert.loadFailed': '专家目录加载失败，请重试。',
    'agents.expert.divisionsFailed': '分部加载失败，请重试。',
    'agents.expert.unavailableHint': '当前客户端尚未接入专家目录服务。',
    'agents.expert.retry': '重试',
    'agents.expert.loadMore': '加载更多',
    'agents.expert.detailTitle': '专家详情',
    'agents.expert.detailClose': '关闭',
    'agents.expert.openHint': '查看专家详情',
    'agents.expert.startChat': '开始对话',
    'agents.expert.persona': '专家设定',
    'agents.expert.personaLoading': '正在加载专家设定…',
    'agents.expert.personaFailed': '专家设定加载失败，请重试。',
    'agents.expert.expertCount': '{{count}} 位专家',
    'agents.expert.tagsLabel': '标签',
  },
};

String translateAgentsExpertMessage(String localeTag, String key) {
  final tag = resolveSdkworkAgentsLocaleTag(localeTag);
  final messages = agentsExpertMessages[tag] ??
      agentsExpertMessages[sdkworkAgentsDefaultLocaleTag]!;
  final value = messages[key];
  return value != null && value.isNotEmpty ? value : key;
}

String Function(String) createAgentsExpertTranslator(String localeTag) {
  final tag = resolveSdkworkAgentsLocaleTag(localeTag);
  return (String key) => translateAgentsExpertMessage(tag, key);
}
