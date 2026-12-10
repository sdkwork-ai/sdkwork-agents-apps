/**
 * Connector discovery copy (zh-CN).
 *
 * Fragment path follows `I18N_SPEC.md` section 6.1:
 * `<locale>/<domain>/<capability>/<fragment>`. Key families mirror the H5 root so
 * every client speaks one vocabulary.
 */
export const agentsMpConnectorDiscoverZhCn = {
  "agents.discover.connector.title": "连接器",
  "agents.discover.connector.hint": "浏览 MCP 连接器目录",
  "agents.connector.title": "连接器",
  "agents.connector.searchPlaceholder": "搜索连接器、厂商或能力",
  "agents.connector.searchLabel": "搜索连接器",
  "agents.connector.allCategories": "全部",
  "agents.connector.loading": "正在加载连接器目录…",
  "agents.connector.empty": "没有匹配的连接器。",
  "agents.connector.loadFailed": "连接器目录加载失败，请重试。",
  "agents.connector.unavailable": "当前客户端尚未接入连接器目录服务。",
  "agents.connector.retry": "重试",
  "agents.connector.loadMore": "加载更多",
  "agents.connector.detailTitle": "连接器详情",
  "agents.connector.detailClose": "关闭",
  "agents.connector.openHint": "查看连接器详情",
  "agents.connector.featured": "精选",
  "agents.connector.vendor": "厂商：{{vendor}}",
  "agents.connector.servers": "服务挂载",
  "agents.connector.prompts": "{{count}} 个引导提示词",
  "agents.connector.homepage": "主页",
  "agents.connector.transport": "传输：{{transport}}",
  "agents.connector.tagsLabel": "标签",
  "agents.connector.back": "返回",
} as const;

export type AgentsMpConnectorDiscoverMessageKey = keyof typeof agentsMpConnectorDiscoverZhCn;
