/// Skill discovery copy for the Agents Flutter mobile root.
///
/// Placement note (`I18N_SPEC.md` section 6.1): authored Flutter fragments use
/// `.arb`/`.json` under `lib/src/i18n/<locale>/<domain>/<capability>/`. These
/// `const` maps are **code-level defaults** until the `gen_l10n` projection
/// replaces them. Keys mirror the PC, H5, and mini program roots verbatim.
library;

import 'package:sdkwork_agents_flutter_mobile_commons/sdkwork_agents_flutter_mobile_commons.dart';

const Map<String, Map<String, String>> agentsSkillMessages =
    <String, Map<String, String>>{
  'en-US': <String, String>{
    'agents.skill.title': 'Skills',
    'agents.skill.searchPlaceholder': 'Search skills, workflows, or tags',
    'agents.skill.allCategories': 'All',
    'agents.skill.loading': 'Loading the skills marketplace…',
    'agents.skill.empty': 'No skills match your search.',
    'agents.skill.loadFailed':
        'The skills marketplace failed to load. Try again.',
    'agents.skill.unavailableHint':
        'This client has no skills marketplace composed.',
    'agents.skill.categoriesFailed': 'Categories failed to load. Retry.',
    'agents.skill.retry': 'Retry',
    'agents.skill.loadMore': 'Load more',
    'agents.skill.detailTitle': 'Skill details',
    'agents.skill.detailClose': 'Close',
    'agents.skill.openHint': 'View skill details',
    'agents.skill.installCount': '{{count}} installs',
    'agents.skill.version': 'Version {{version}}',
    'agents.skill.tagsLabel': 'Tags',
  },
  'zh-CN': <String, String>{
    'agents.skill.title': '技能',
    'agents.skill.searchPlaceholder': '搜索技能、工作流或标签',
    'agents.skill.allCategories': '全部',
    'agents.skill.loading': '正在加载技能市场…',
    'agents.skill.empty': '没有匹配的技能。',
    'agents.skill.loadFailed': '技能市场加载失败，请重试。',
    'agents.skill.unavailableHint': '当前客户端尚未接入技能市场服务。',
    'agents.skill.categoriesFailed': '分类加载失败，请重试。',
    'agents.skill.retry': '重试',
    'agents.skill.loadMore': '加载更多',
    'agents.skill.detailTitle': '技能详情',
    'agents.skill.detailClose': '关闭',
    'agents.skill.openHint': '查看技能详情',
    'agents.skill.installCount': '{{count}} 次安装',
    'agents.skill.version': '版本 {{version}}',
    'agents.skill.tagsLabel': '标签',
  },
};

String translateAgentsSkillMessage(String localeTag, String key) {
  final tag = resolveSdkworkAgentsLocaleTag(localeTag);
  final messages = agentsSkillMessages[tag] ??
      agentsSkillMessages[sdkworkAgentsDefaultLocaleTag]!;
  final value = messages[key];
  return value != null && value.isNotEmpty ? value : key;
}

String Function(String) createAgentsSkillTranslator(String localeTag) {
  final tag = resolveSdkworkAgentsLocaleTag(localeTag);
  return (String key) => translateAgentsSkillMessage(tag, key);
}
