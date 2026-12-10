/**
 * Knowledge discovery copy (zh-CN).
 *
 * Fragment path follows `I18N_SPEC.md` section 6.1:
 * `<locale>/<domain>/<capability>/<fragment>`. Key families mirror the H5 root so
 * every client speaks one vocabulary.
 */
export const agentsMpKnowledgeDiscoverZhCn = {
  "agents.discover.knowledge.title": "知识库",
  "agents.discover.knowledge.hint": "浏览知识库并订阅",
  "agents.knowledge.title": "知识库",
  "agents.knowledge.searchPlaceholder": "搜索知识库、主题或作者",
  "agents.knowledge.searchLabel": "搜索知识库",
  "agents.knowledge.loading": "正在加载知识库…",
  "agents.knowledge.empty": "暂时没有可浏览的知识库。",
  "agents.knowledge.loadFailed": "知识库加载失败，请重试。",
  "agents.knowledge.unavailable": "当前客户端尚未接入知识库服务。",
  "agents.knowledge.retry": "重试",
  "agents.knowledge.loadMore": "加载更多",
  "agents.knowledge.subscribe": "订阅",
  "agents.knowledge.subscribed": "已订阅",
  "agents.knowledge.subscribeFailed": "订阅操作失败，请重试。",
  "agents.knowledge.subscribers": "{{count}} 人订阅",
  "agents.knowledge.documents": "{{count}} 篇文档",
  "agents.knowledge.author": "作者：{{author}}",
  "agents.knowledge.detailTitle": "知识库详情",
  "agents.knowledge.detailClose": "关闭",
  "agents.knowledge.openHint": "查看知识库详情",
  "agents.knowledge.tagsLabel": "标签",
  "agents.knowledge.back": "返回",
} as const;

export type AgentsMpKnowledgeDiscoverMessageKey = keyof typeof agentsMpKnowledgeDiscoverZhCn;
