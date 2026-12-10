const runtime = require("../../../runtime/agents-app");

const PAGE_SIZE = 20;

function buildCopy() {
  const translate = (key) => runtime.translateAgentsMpConnectorText(key);
  return {
    title: translate("agents.connector.title"),
    back: translate("agents.connector.back"),
    searchPlaceholder: translate("agents.connector.searchPlaceholder"),
    searchLabel: translate("agents.connector.searchLabel"),
    allCategories: translate("agents.connector.allCategories"),
    loading: translate("agents.connector.loading"),
    empty: translate("agents.connector.empty"),
    loadFailed: translate("agents.connector.loadFailed"),
    unavailable: translate("agents.connector.unavailable"),
    retry: translate("agents.connector.retry"),
    loadMore: translate("agents.connector.loadMore"),
    detailTitle: translate("agents.connector.detailTitle"),
    detailClose: translate("agents.connector.detailClose"),
    openHint: translate("agents.connector.openHint"),
    featured: translate("agents.connector.featured"),
    vendor: translate("agents.connector.vendor"),
    servers: translate("agents.connector.servers"),
    prompts: translate("agents.connector.prompts"),
    homepage: translate("agents.connector.homepage"),
    transport: translate("agents.connector.transport"),
    tagsLabel: translate("agents.connector.tagsLabel"),
  };
}

function toViewCard(connector, copy) {
  return {
    id: connector.id,
    entryKey: connector.entryKey,
    name: connector.name,
    summary: connector.summary,
    vendorText: connector.vendor ? copy.vendor.replace("{{vendor}}", connector.vendor) : "",
    transportText: connector.transport
      ? copy.transport.replace("{{transport}}", connector.transport)
      : "",
    featured: connector.featured,
    tags: connector.tags,
  };
}

function toViewDetail(detail, copy) {
  return {
    ...toViewCard(detail, copy),
    description: detail.description ?? "",
    homepage: detail.homepage ?? "",
    promptsText: copy.prompts.replace("{{count}}", String(detail.promptCount)),
    servers: detail.servers.map((server) => ({
      serverKey: server.serverKey,
      serverName: server.serverName,
      transportText: server.transport
        ? copy.transport.replace("{{transport}}", server.transport)
        : "",
      url: server.url ?? "",
    })),
  };
}

/**
 * Connector browse surface (`app.agents.connector.browse`).
 *
 * Reads the MCP connector catalog through the connector capability service; the
 * detail sheet reads one entry, then renders its vendor, transports, server
 * mounts, and guided-prompt count. The surface is read-only: browsing never
 * mounts a server. When the MCP transport is not composed the page renders the
 * explicit unavailable state.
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
    detailStatus: "ready",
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
    this.services.connector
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
        // "all" chip and the unfiltered catalog usable.
      });
  },

  load(reset, done) {
    const finish = () => {
      if (typeof done === "function") done();
    };
    const service = this.services.connector;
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
    const visible = runtime.filterAgentsMpConnectors(this.rawItems, this.data.query);
    this.setData({
      status: visible.length === 0 ? "empty" : "ready",
      loadingMore: false,
      hasMore: Boolean(hasMore) && this.data.query.trim().length === 0,
      viewItems: visible.map((connector) => toViewCard(connector, copy)),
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
    const { key } = event.currentTarget.dataset;
    const connector = this.rawItems.find((entry) => entry.entryKey === key);
    if (!connector) {
      return;
    }
    this.setData({
      detailOpen: true,
      detail: toViewCard(connector, this.data.t),
      detailStatus: "loading",
    });
    this.services.connector
      .retrieve(connector.entryKey)
      .then((detail) => {
        this.setData({ detail: toViewDetail(detail, this.data.t), detailStatus: "ready" });
      })
      .catch(() => {
        this.setData({ detailStatus: "error" });
      });
  },

  onCloseDetail() {
    this.setData({ detailOpen: false, detail: null, detailStatus: "ready" });
  },

  onRetry() {
    this.load(true);
  },
});
