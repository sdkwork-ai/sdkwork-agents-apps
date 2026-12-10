const runtime = require("../../runtime/agents-app");

/** Tab id of this page in the shared shell tab set. */
const TAB_ID = "discover";

function buildCopy() {
  const translate = runtime.translateAgentsMpShellText;
  return {
    title: translate("agents.mobile.tab.discover"),
    profileEntry: translate("agents.mobile.nav.profileEntry"),
  };
}

/**
 * 发现 hub (`app.agents.discover.index`).
 *
 * The hub is navigation composition only: it declares entry icon, title, hint,
 * and destination and renders no capability data. Each destination page reads its
 * own owning App SDK through a service composed in the application root
 * (`specs/discovery-capabilities.spec.json`).
 */
function buildGroups() {
  const shell = runtime.translateAgentsMpShellText;
  return [
    {
      key: "inspiration",
      entries: [
        {
          key: "inspiration",
          title: shell("agents.mobile.tab.inspiration"),
          url: `/${runtime.AGENTS_MP_INSPIRATION_PAGE}`,
          glyph: "✦",
        },
      ],
    },
    {
      key: "knowledge",
      entries: [
        {
          key: "knowledge",
          title: runtime.translateAgentsMpKnowledgeText("agents.discover.knowledge.title"),
          url: `/${runtime.AGENTS_MP_KNOWLEDGE_PAGE}`,
          glyph: "▤",
        },
      ],
    },
    {
      key: "capabilities",
      entries: [
        {
          key: "expert",
          title: runtime.translateAgentsMpExpertText("agents.discover.expert.title"),
          url: `/${runtime.AGENTS_MP_EXPERT_PAGE}`,
          glyph: "∞",
        },
        {
          key: "skill",
          title: runtime.translateAgentsMpSkillText("agents.discover.skill.title"),
          url: `/${runtime.AGENTS_MP_SKILL_PAGE}`,
          glyph: "◈",
        },
        {
          key: "connector",
          title: runtime.translateAgentsMpConnectorText("agents.discover.connector.title"),
          url: `/${runtime.AGENTS_MP_CONNECTOR_PAGE}`,
          glyph: "◎",
        },
      ],
    },
  ];
}

Page({
  data: {
    t: {},
    statusBarHeight: 24,
    headerHeight: 68,
    bottomInset: 52,
    groups: [],
    themeClass: "",
  },

  onLoad() {
    const insets = runtime.getAgentsMpWindowInsets();
    this.setData({
      t: buildCopy(),
      groups: buildGroups(),
      statusBarHeight: insets.statusBarHeight,
      headerHeight: insets.headerHeight,
      bottomInset: 52 + insets.safeAreaBottom,
    });
  },

  onShow() {
    const tabBar = this.getTabBar && this.getTabBar();
    if (tabBar) {
      tabBar.setActive(TAB_ID);
    }
    // Re-apply the stored theme and copy: the preference and the locale can both
    // change on the settings page while this tab instance stays alive.
    this.setData({
      t: buildCopy(),
      groups: buildGroups(),
      themeClass: runtime.resolveAgentsMpThemeClass(),
    });
  },

  onEntryTap(event) {
    const { url } = event.currentTarget.dataset;
    if (typeof url !== "string" || url.length === 0) {
      return;
    }
    wx.navigateTo({ url });
  },

  /** Avatar entry: every tab page reaches the profile hub the same way. */
  onOpenProfile() {
    wx.navigateTo({ url: runtime.AGENTS_MP_PROFILE_PAGE_URL });
  },
});
