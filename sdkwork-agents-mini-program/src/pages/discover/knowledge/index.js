const runtime = require("../../../runtime/agents-app");

const PAGE_SIZE = 20;

function buildCopy() {
  const translate = (key) => runtime.translateAgentsMpKnowledgeText(key);
  return {
    title: translate("agents.knowledge.title"),
    back: translate("agents.knowledge.back"),
    searchPlaceholder: translate("agents.knowledge.searchPlaceholder"),
    searchLabel: translate("agents.knowledge.searchLabel"),
    loading: translate("agents.knowledge.loading"),
    empty: translate("agents.knowledge.empty"),
    loadFailed: translate("agents.knowledge.loadFailed"),
    unavailable: translate("agents.knowledge.unavailable"),
    retry: translate("agents.knowledge.retry"),
    loadMore: translate("agents.knowledge.loadMore"),
    subscribe: translate("agents.knowledge.subscribe"),
    subscribed: translate("agents.knowledge.subscribed"),
    subscribeFailed: translate("agents.knowledge.subscribeFailed"),
    subscribers: translate("agents.knowledge.subscribers"),
    documents: translate("agents.knowledge.documents"),
    author: translate("agents.knowledge.author"),
    detailTitle: translate("agents.knowledge.detailTitle"),
    detailClose: translate("agents.knowledge.detailClose"),
    openHint: translate("agents.knowledge.openHint"),
    tagsLabel: translate("agents.knowledge.tagsLabel"),
  };
}

function toViewItem(item, copy) {
  const meta = [
    typeof item.subscriberCount === "number"
      ? copy.subscribers.replace("{{count}}", String(item.subscriberCount))
      : "",
    typeof item.documentCount === "number"
      ? copy.documents.replace("{{count}}", String(item.documentCount))
      : "",
  ].filter(Boolean);
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    authorText: item.author ? copy.author.replace("{{author}}", item.author) : "",
    metaText: meta.join(" · "),
    tags: item.tags,
    subscribed: item.subscribed,
    subscribeLabel: item.subscribed ? copy.subscribed : copy.subscribe,
  };
}

/**
 * Knowledge browse surface (`app.agents.knowledge.browse`).
 *
 * The listing and the subscribe/unsubscribe command come from the knowledge
 * capability service. When the knowledgebase transport is not composed the page
 * renders the explicit unavailable state instead of sample listings
 * (`specs/discovery-capabilities.spec.json`).
 */
Page({
  data: {
    t: {},
    statusBarHeight: 24,
    headerHeight: 68,
    bottomInset: 0,
    query: "",
    viewItems: [],
    status: "loading",
    hasMore: false,
    loadingMore: false,
    pendingId: "",
    detailOpen: false,
    detail: null,
    themeClass: "",
  },

  onLoad() {
    const insets = runtime.getAgentsMpWindowInsets();
    this.rawItems = [];
    this.nextCursor = undefined;
    this.serverHasMore = false;
    this.setData({
      t: buildCopy(),
      statusBarHeight: insets.statusBarHeight,
      headerHeight: insets.headerHeight,
      bottomInset: insets.safeAreaBottom,
    });
    this.services = runtime.getAgentsMpRuntimeServices();
    this.load(true);
  },

  onShow() {
    const copy = buildCopy();
    this.setData({ t: copy, themeClass: runtime.resolveAgentsMpThemeClass() });
    if (this.rawItems && this.rawItems.length > 0) {
      this.render(copy);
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

  load(reset, done) {
    const finish = () => {
      if (typeof done === "function") done();
    };
    const service = this.services.knowledge;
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
    const visible = runtime.filterAgentsMpKnowledgeItems(this.rawItems, this.data.query);
    this.setData({
      status: visible.length === 0 ? "empty" : "ready",
      loadingMore: false,
      hasMore: Boolean(hasMore) && this.data.query.trim().length === 0,
      viewItems: visible.map((item) => toViewItem(item, copy)),
    });
  },

  onSearchInput(event) {
    const query = event.detail.value;
    this.setData({ query });
    this.render(this.data.t, this.serverHasMore);
  },

  onLoadMore() {
    if (this.data.loadingMore || !this.data.hasMore) {
      return;
    }
    this.load(false);
  },

  onCardTap(event) {
    const { id } = event.currentTarget.dataset;
    const item = this.rawItems.find((entry) => entry.id === id);
    if (!item) {
      return;
    }
    this.setData({
      detailOpen: true,
      detail: toViewItem(item, this.data.t),
    });
  },

  onCloseDetail() {
    this.setData({ detailOpen: false, detail: null });
  },

  onToggleSubscribe(event) {
    const { id } = event.currentTarget.dataset;
    const item = this.rawItems.find((entry) => entry.id === id);
    if (!item || this.data.pendingId) {
      return;
    }
    const next = !item.subscribed;
    this.setData({ pendingId: id });
    this.services.knowledge
      .setSubscribed(id, next)
      .then(() => {
        this.rawItems = runtime.applyAgentsMpKnowledgeSubscription(this.rawItems, id, next);
        this.render(this.data.t, this.serverHasMore);
        if (this.data.detail && this.data.detail.id === id) {
          this.setData({
            detail: {
              ...this.data.detail,
              subscribed: next,
              subscribeLabel: next ? this.data.t.subscribed : this.data.t.subscribe,
            },
          });
        }
      })
      .catch(() => {
        wx.showToast({ title: this.data.t.subscribeFailed, icon: "none" });
      })
      .then(
        () => this.setData({ pendingId: "" }),
        () => this.setData({ pendingId: "" }),
      );
  },

  onRetry() {
    this.load(true);
  },
});
