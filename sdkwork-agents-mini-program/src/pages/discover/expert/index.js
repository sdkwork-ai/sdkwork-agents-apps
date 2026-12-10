const runtime = require("../../../runtime/agents-app");

const PAGE_SIZE = 20;
/** Conversation tab page addressed with `wx.switchTab` (tab pages take no query). */
const CONVERSATION_TAB_URL = "/pages/conversation/index";

function buildCopy() {
  const translate = (key) => runtime.translateAgentsMpExpertText(key);
  return {
    title: translate("agents.expert.title"),
    back: translate("agents.expert.back"),
    searchPlaceholder: translate("agents.expert.searchPlaceholder"),
    searchLabel: translate("agents.expert.searchLabel"),
    allDivisions: translate("agents.expert.allDivisions"),
    loading: translate("agents.expert.loading"),
    empty: translate("agents.expert.empty"),
    loadFailed: translate("agents.expert.loadFailed"),
    unavailable: translate("agents.expert.unavailable"),
    retry: translate("agents.expert.retry"),
    loadMore: translate("agents.expert.loadMore"),
    detailTitle: translate("agents.expert.detailTitle"),
    detailClose: translate("agents.expert.detailClose"),
    openHint: translate("agents.expert.openHint"),
    startChat: translate("agents.expert.startChat"),
    persona: translate("agents.expert.persona"),
    personaLoading: translate("agents.expert.personaLoading"),
    personaUnavailable: translate("agents.expert.personaUnavailable"),
    expertCount: translate("agents.expert.expertCount"),
    tagsLabel: translate("agents.expert.tagsLabel"),
  };
}

function toViewCard(expert) {
  return {
    slug: expert.slug,
    agentId: expert.agentId,
    name: runtime.resolveAgentsMpExpertLabel(expert),
    description: runtime.resolveAgentsMpExpertDescription(expert),
    emoji: expert.emoji,
    tags: expert.tags,
  };
}

/**
 * Expert browse surface (`app.agents.expert.browse`).
 *
 * Reads the Agents app SDK expert catalog through the expert capability service;
 * the detail sheet loads the persona through `ai.experts.retrieve` and offers a
 * direct hand-off into the conversation tab by `agentId`. When the catalog
 * transport is not composed the page renders the explicit unavailable state.
 */
Page({
  data: {
    t: {},
    statusBarHeight: 24,
    headerHeight: 68,
    bottomInset: 0,
    query: "",
    divisionCode: "",
    divisions: [],
    viewItems: [],
    status: "loading",
    hasMore: false,
    loadingMore: false,
    detailOpen: false,
    detail: null,
    personaStatus: "ready",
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
      divisions: [{ code: "", label: copy.allDivisions }],
      statusBarHeight: insets.statusBarHeight,
      headerHeight: insets.headerHeight,
      bottomInset: insets.safeAreaBottom,
    });
    this.services = runtime.getAgentsMpRuntimeServices();
    this.loadDivisions();
    this.load(true);
  },

  onShow() {
    const copy = buildCopy();
    this.setData({ t: copy, themeClass: runtime.resolveAgentsMpThemeClass() });
    if (this.rawItems && this.rawItems.length > 0) {
      this.render(copy, this.serverHasMore, this.data.divisionCode);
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

  loadDivisions() {
    const copy = this.data.t;
    this.services.expert
      .listDivisions()
      .then((divisions) => {
        if (divisions.length === 0) {
          return;
        }
        this.setData({
          divisions: [
            { code: "", label: copy.allDivisions },
            ...divisions.map((division) => ({
              code: division.code,
              label: `${runtime.resolveAgentsMpExpertLabel(division)} · ${copy.expertCount.replace(
                "{{count}}",
                String(division.expertCount),
              )}`,
            })),
          ],
        });
      })
      .catch(() => {
        // The division filter is optional chrome; a failed read leaves the
        // "all divisions" chip and the unfiltered catalog usable.
      });
  },

  load(reset, done) {
    const finish = () => {
      if (typeof done === "function") done();
    };
    const service = this.services.expert;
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
        ...(this.data.divisionCode ? { divisionCode: this.data.divisionCode } : {}),
        ...(reset || !this.nextCursor ? {} : { cursor: this.nextCursor }),
      })
      .then((page) => {
        this.rawItems = reset ? [...page.items] : this.rawItems.concat(page.items);
        this.nextCursor = page.nextCursor;
        this.serverHasMore = page.hasMore;
        this.render(this.data.t, page.hasMore, this.data.divisionCode);
      })
      .catch(() => {
        this.setData({ status: "error", loadingMore: false });
      })
      .then(finish, finish);
  },

  render(copy = this.data.t, hasMore = this.serverHasMore, divisionCode = this.data.divisionCode) {
    const visible = runtime.filterAgentsMpExperts(this.rawItems, this.data.query);
    this.setData({
      status: visible.length === 0 ? "empty" : "ready",
      loadingMore: false,
      // A free-text filter narrows the loaded items, so "load more" only offers
      // the server's next page while no query is typed.
      hasMore: Boolean(hasMore) && this.data.query.trim().length === 0,
      divisionCode,
      viewItems: visible.map(toViewCard),
    });
  },

  onSearchInput(event) {
    this.setData({ query: event.detail.value });
    this.render(this.data.t, this.serverHasMore, this.data.divisionCode);
  },

  onSearchConfirm() {
    this.appliedQuery = this.data.query;
    this.load(true);
  },

  onDivisionTap(event) {
    const { code } = event.currentTarget.dataset;
    const divisionCode = typeof code === "string" ? code : "";
    if (divisionCode === this.data.divisionCode) {
      return;
    }
    this.setData({ divisionCode });
    this.load(true);
  },

  onLoadMore() {
    if (this.data.loadingMore || !this.data.hasMore) {
      return;
    }
    this.load(false);
  },

  onCardTap(event) {
    const { slug } = event.currentTarget.dataset;
    const expert = this.rawItems.find((entry) => entry.slug === slug);
    if (!expert) {
      return;
    }
    this.setData({
      detailOpen: true,
      detail: toViewCard(expert),
      personaStatus: "loading",
    });
    this.services.expert
      .retrieve(expert.slug)
      .then((detail) => {
        this.setData({
          detail: { ...toViewCard(detail), persona: detail.persona },
          personaStatus: "ready",
        });
      })
      .catch(() => {
        this.setData({ personaStatus: "unavailable" });
      });
  },

  onCloseDetail() {
    this.setData({ detailOpen: false, detail: null, personaStatus: "ready" });
  },

  /**
   * Starts a chat with the expert.
   *
   * The conversation surface is a tab page, so `wx.switchTab` cannot carry a
   * query. The chosen agent is written to the documented hand-off key and the
   * conversation page applies it on show.
   */
  onStartChat() {
    const detail = this.data.detail;
    if (!detail || typeof detail.agentId !== "string" || detail.agentId.length === 0) {
      return;
    }
    try {
      wx.setStorageSync(runtime.AGENTS_MP_EXPERT_CONVERSATION_AGENT_STORAGE_KEY, detail.agentId);
    } catch {
      wx.showToast({ title: this.data.t.personaUnavailable, icon: "none" });
      return;
    }
    this.setData({ detailOpen: false, detail: null, personaStatus: "ready" });
    wx.switchTab({ url: CONVERSATION_TAB_URL });
  },

  onRetry() {
    this.load(true);
  },
});
