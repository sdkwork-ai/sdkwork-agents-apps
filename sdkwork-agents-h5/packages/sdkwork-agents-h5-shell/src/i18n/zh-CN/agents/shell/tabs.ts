/**
 * Bottom-tab labels for the Agents mobile shell surface.
 *
 * Fragment path follows `I18N_SPEC.md` section 6.1:
 * `<locale>/<domain>/<capability>/<fragment>`. The tab keys are the contract's
 * `titleKey` values (`specs/client-page-parity.spec.json`), so every client
 * root labels the same surfaces.
 */
export const agentsShellTabsZhCn = {
  "agents.mobile.tab.chat": "对话",
  "agents.mobile.tab.discover": "发现",
  "agents.discover.knowledge.title": "知识库",
  "agents.discover.knowledge.hint": "浏览公开知识与订阅主题",
  "agents.discover.expert.title": "专家",
  "agents.discover.expert.hint": "22 个领域分部与专家团队",
  "agents.discover.skill.title": "技能",
  "agents.discover.skill.hint": "发现可复用的技能与工作流",
  "agents.discover.connector.title": "连接器",
  "agents.discover.connector.hint": "连接外部模型与工具服务",
  "agents.discover.inspiration.hint": "浏览社区灵感与创作提示词",
  "agents.discover.group.capabilities": "能力",
  "agents.mobile.tab.inspiration": "灵感",
  "agents.mobile.tab.creative": "生成",
  "agents.mobile.tab.assets": "资产",
  "agents.mobile.tab.agents": "Agent",
  "agents.mobile.tab.createAgent": "创建 Agent",
  "agents.mobile.tab.membership": "会员",
  "agents.mobile.tab.profile": "我的",
  "agents.mobile.tab.settings": "设置",
  "agents.mobile.assets.detailTitle": "资产详情",
  "agents.mobile.tab.canvas": "画布",
  "agents.mobile.tab.tasks": "任务",
  "agents.mobile.tab.experts": "专家",
  "agents.mobile.tab.library": "资料库",
  "agents.mobile.tab.automation": "自动化",
  "agents.mobile.tab.projects": "项目",
  "agents.mobile.tab.market": "市场",
  "agents.mobile.tab.myAgents": "我的智能体",
  "agents.mobile.history.title": "会话记录",
  "agents.mobile.nav.back": "返回",
  "agents.mobile.nav.more": "更多",
  "agents.mobile.nav.retry": "重试",
  "agents.mobile.nav.close": "关闭",
  "agents.mobile.nav.profileEntry": "打开个人中心",
} as const;

export type AgentsShellTabMessageKey = keyof typeof agentsShellTabsZhCn;
