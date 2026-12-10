/**
 * Expert discovery copy (zh-CN).
 *
 * Fragment path follows `I18N_SPEC.md` section 6.1:
 * `<locale>/<domain>/<capability>/<fragment>`. Key families mirror the H5 root so
 * every client speaks one vocabulary.
 */
export const agentsMpExpertDiscoverZhCn = {
  "agents.discover.expert.title": "专家",
  "agents.discover.expert.hint": "浏览专家并开始对话",
  "agents.expert.title": "专家",
  "agents.expert.searchPlaceholder": "搜索专家、分部或能力",
  "agents.expert.searchLabel": "搜索专家",
  "agents.expert.allDivisions": "全部分部",
  "agents.expert.loading": "正在加载专家目录…",
  "agents.expert.empty": "没有匹配的专家。",
  "agents.expert.loadFailed": "专家目录加载失败，请重试。",
  "agents.expert.unavailable": "当前客户端尚未接入专家目录服务。",
  "agents.expert.retry": "重试",
  "agents.expert.loadMore": "加载更多",
  "agents.expert.detailTitle": "专家详情",
  "agents.expert.detailClose": "关闭",
  "agents.expert.openHint": "查看专家详情",
  "agents.expert.startChat": "开始对话",
  "agents.expert.persona": "专家设定",
  "agents.expert.personaLoading": "正在加载专家设定…",
  "agents.expert.personaUnavailable": "专家设定暂时无法加载。",
  "agents.expert.expertCount": "{{count}} 位专家",
  "agents.expert.tagsLabel": "标签",
  "agents.expert.back": "返回",
} as const;

export type AgentsMpExpertDiscoverMessageKey = keyof typeof agentsMpExpertDiscoverZhCn;
