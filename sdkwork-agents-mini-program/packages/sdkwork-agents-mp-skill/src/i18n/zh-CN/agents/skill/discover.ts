/**
 * Skill discovery copy (zh-CN).
 *
 * Fragment path follows `I18N_SPEC.md` section 6.1:
 * `<locale>/<domain>/<capability>/<fragment>`. Key families mirror the H5 root so
 * every client speaks one vocabulary.
 */
export const agentsMpSkillDiscoverZhCn = {
  "agents.discover.skill.title": "技能",
  "agents.discover.skill.hint": "浏览技能市场",
  "agents.skill.title": "技能",
  "agents.skill.searchPlaceholder": "搜索技能、工作流或标签",
  "agents.skill.searchLabel": "搜索技能",
  "agents.skill.allCategories": "全部",
  "agents.skill.loading": "正在加载技能市场…",
  "agents.skill.empty": "没有匹配的技能。",
  "agents.skill.loadFailed": "技能市场加载失败，请重试。",
  "agents.skill.unavailable": "当前客户端尚未接入技能市场服务。",
  "agents.skill.retry": "重试",
  "agents.skill.loadMore": "加载更多",
  "agents.skill.detailTitle": "技能详情",
  "agents.skill.detailClose": "关闭",
  "agents.skill.openHint": "查看技能详情",
  "agents.skill.installCount": "{{count}} 次安装",
  "agents.skill.version": "版本 {{version}}",
  "agents.skill.tagsLabel": "标签",
  "agents.skill.back": "返回",
} as const;

export type AgentsMpSkillDiscoverMessageKey = keyof typeof agentsMpSkillDiscoverZhCn;
