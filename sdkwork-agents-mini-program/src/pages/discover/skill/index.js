const runtime = require("../../../runtime/agents-app");

const PAGE_SIZE = 20;

function buildCopy() {
  const translate = (key) => runtime.translateAgentsMpSkillText(key);
  return {
    title: translate("agents.skill.title"),
    back: translate("agents.skill.back"),
    searchPlaceholder: translate("agents.skill.searchPlaceholder"),
    searchLabel: translate("agents.skill.searchLabel"),
    allCategories: translate("agents.skill.allCategories"),
    loading: translate("agents.skill.loading"),
    empty: translate("agents.skill.empty"),
    loadFailed: translate("agents.skill.loadFailed"),
    unavailable: translate("agents.skill.unavailable"),
    retry: translate("agents.skill.retry"),
    loadMore: translate("agents.skill.loadMore"),
    detailTitle: translate("agents.skill.detailTitle"),
    detailClose: translate("agents.skill.detailClose"),
    openHint: translate("agents.skill.openHint"),
    installCount: translate("agents.skill.installCount"),
    version: translate("agents.skill.version"),
    tagsLabel: translate("agents.skill.tagsLabel"),
  };
}

function toViewCard(skill, copy) {
  return {
    id: skill.id,
    name: skill.name,
    summary: skill.summary,
    description: skill.description ?? "",
    categories: skill.categories,
    tags: skill.tags,
    installText:
      typeof skill.installCount === "number"
        ? copy.installCount.replace("{{count}}", String(skill.installCount))
        : "",
    versionText: skill.version ? copy.version.replace("{{version}}", skill.version) : "",
  };
}

/**
 * Skill browse surface (`app.agents.skill.browse`).
 *
 * Reads the skills marketplace and category registry through the skill
 * capability service. The surface is read-only: it never installs a skill, so no
 * write command is exposed here. When the marketplace transport is not composed
 * the page renders the explicit unavailable state.
 */
Page({
  data: {
    t: {},
    statusBarHeight: 24,
    headerHeight: 68,
    bottomInset: 0,
    query: "",
    categoryCode: "",
    categories: [],
    viewItems: [],
    status: "loading",
    hasMore: false,
    loadingMore: false,
    detailOpen: false,
    detail: null,
    themeClass: "",
  },

  onLoad() {
    const insets = runtime.getAgentsMpWindowInsets();
    const copy = buildCopy();
    this.rawItems = [];
    this.nextCursor = undefined;
    this.appliedQuery = "";
    this.serverHasMore = false;
    this.setData({
      t: copy,
      categories: [{ code: "", label: copy.allCategories }],
      statusBarHeight: insets.statusBarHeight,
      headerHeight: insets.headerHeight,
      bottomInset: insets.safeAreaBottom,
    });
    this.services = runtime.getAgentsMpRuntimeServices();
    this.loadCategories();
    this.load(true);
  },

  onShow() {
    const copy = buildCopy();
    this.setData({ t: copy, themeClass: runtime.resolveAgentsMpThemeClass() });
    if (this.rawItems && this.rawItems.length > 0) {
      this.render(copy, this.serverHasMore);
    }
  },

  onBack() {
    if (getCurrentPages().length > 1) {
      wx.navigateBack();
      return;
    }
    wx.switchTab({ url: `/${runtime.AGENTS_MP_DISCOVER_PAGE}` });
  },

  onPullDownRefresh() {
    this.load(true, () => wx.stopPullDownRefresh());
  },

  loadCategories() {
    const copy = this.data.t;
    this.services.skill
      .listCategories()
      .then((categories) => {
        if (categories.length === 0) {
          return;
        }
        this.setData({
          categories: [
            { code: "", label: copy.allCategories },
            ...categories.map((category) => ({ code: category.code, label: category.name })),
          ],
        });
      })
      .catch(() => {
        // The category filter is optional chrome; a failed read leaves the
        // "all" chip and the unfiltered marketplace usable.
      });
  },

  load(reset, done) {
    const finish = () => {
      if (typeof done === "function") done();
    };
    const service = this.services.skill;
    if (service.availability === "unavailable") {
      this.setData({ status: "unavailable" });
      finish();
      return;
    }
    if (reset) {
      this.rawItems = [];
      this.nextCursor = undefined;
    }
    this.setData(reset ? { status: "loading" } : { loadingMore: true });
    service
      .list({
        pageSize: PAGE_SIZE,
        ...(this.appliedQuery.trim() ? { query: this.appliedQuery } : {}),
        ...(this.data.categoryCode ? { categoryCode: this.data.categoryCode } : {}),
        ...(reset || !this.nextCursor ? {} : { cursor: this.nextCursor }),
      })
      .then((page) => {
        this.rawItems = reset ? [...page.items] : this.rawItems.concat(page.items);
        this.nextCursor = page.nextCursor;
        this.serverHasMore = page.hasMore;
        this.render(this.data.t, page.hasMore);
      })
      .catch(() => {
        this.setData({ status: "error", loadingMore: false });
      })
      .then(finish, finish);
  },

  render(copy = this.data.t, hasMore = this.serverHasMore) {
    const visible = runtime.filterAgentsMpSkills(this.rawItems, this.data.query);
    this.setData({
      status: visible.length === 0 ? "empty" : "ready",
      loadingMore: false,
      hasMore: Boolean(hasMore) && this.data.query.trim().length === 0,
      viewItems: visible.map((skill) => toViewCard(skill, copy)),
    });
  },

  onSearchInput(event) {
    this.setData({ query: event.detail.value });
    this.render(this.data.t, this.serverHasMore);
  },

  onSearchConfirm() {
    this.appliedQuery = this.data.query;
    this.load(true);
  },

  onCategoryTap(event) {
    const { code } = event.currentTarget.dataset;
    const categoryCode = typeof code === "string" ? code : "";
    if (categoryCode === this.data.categoryCode) {
      return;
    }
    this.setData({ categoryCode });
    this.load(true);
  },

  onLoadMore() {
    if (this.data.loadingMore || !this.data.hasMore) {
      return;
    }
    this.load(false);
  },

  onCardTap(event) {
    const { id } = event.currentTarget.dataset;
    const skill = this.rawItems.find((entry) => entry.id === id);
    if (!skill) {
      return;
    }
    this.setData({ detailOpen: true, detail: toViewCard(skill, this.data.t) });
  },

  onCloseDetail() {
    this.setData({ detailOpen: false, detail: null });
  },

  onRetry() {
    this.load(true);
  },
});
