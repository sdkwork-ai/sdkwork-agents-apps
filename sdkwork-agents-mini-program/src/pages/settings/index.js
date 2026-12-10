const runtime = require("../../runtime/agents-app");

function translate(key) {
  return runtime.translateAgentsMpShellText(key);
}

function buildCopy() {
  return {
    title: translate("agents.settings.title"),
    back: translate("agents.settings.back"),
    search: translate("agents.settings.search"),
    save: translate("agents.settings.save"),
    discard: translate("agents.settings.discard"),
    saved: translate("agents.settings.saved"),
  };
}

function buildMessageOverrides() {
  return {
    "agents.settings.session": translate("agents.settings.session"),
    "agents.settings.session.description": translate("agents.settings.session.description"),
    "agents.settings.signOut": translate("agents.settings.signOut"),
  };
}

function readInsets() {
  const insets = runtime.getAgentsMpWindowInsets();
  return {
    statusBarHeight: insets.statusBarHeight,
    headerHeight: insets.headerHeight,
    bottomInset: insets.safeAreaBottom,
  };
}

/**
 * 设置中心 (`app.agents.settings.index`).
 *
 * Platform-owned composition: the appbase settings runtime owns the catalog,
 * values, validation, and storage keys, and the platform WeChat binding projects
 * state and forwards intents. This page only renders the projection, forwards
 * events, and performs application commands
 * (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3).
 */
Page({
  data: {
    t: {},
    statusBarHeight: 24,
    headerHeight: 68,
    bottomInset: 0,
    themeClass: "",
    status: "idle",
    view: "list",
    navigation: [],
    activeSection: null,
    query: "",
    dirtyCount: 0,
    savebarVisible: false,
    readOnly: false,
  },

  onLoad() {
    this.copy = buildCopy();
    this.catalog = runtime.createAgentsMpSettingsCatalog();
    this.settingsRuntime = runtime.createAgentsMpSettingsRuntime(
      runtime.createAgentsMpSettingsStorage({
        getStorageSync: (key) => wx.getStorageSync(key),
        setStorageSync: (key, value) => wx.setStorageSync(key, value),
        removeStorageSync: (key) => wx.removeStorageSync(key),
      }),
    );
    this.binding = runtime.createAgentsMpSettingsBinding(this.settingsRuntime, {
      catalog: this.catalog,
      locale: runtime.getAgentsMpShellLocale(),
      messageOverrides: buildMessageOverrides(),
    });
    this.setData({ ...readInsets(), t: this.copy });
    this.binding.attach((model) => this.applyModel(model));
    void this.settingsRuntime
      .load()
      .then(() => {
        this.applyShellPreferences();
        this.applyModel(this.binding.getData());
      })
      .catch(() => {
        this.applyModel(this.binding.getData());
      });
  },

  onUnload() {
    this.binding?.detach();
    this.settingsRuntime?.destroy();
  },

  onShow() {
    this.copy = buildCopy();
    this.setData({ t: this.copy, themeClass: runtime.resolveAgentsMpThemeClass() });
  },

  applyShellPreferences() {
    const { theme, locale } = runtime.readAgentsMpSettingsShellValues(this.settingsRuntime);
    const resolved = runtime.applyAgentsMpTheme(theme);
    runtime.applyAgentsMpLocale(locale);
    this.setData({ themeClass: resolved === "dark" ? "theme-dark" : "" });
  },

  applyModel(model) {
    this.setData({
      status: model.status,
      view: model.view,
      navigation: model.navigation,
      activeSection: model.activeSection,
      query: model.query,
      dirtyCount: model.dirtyCount,
      savebarVisible: model.savebarVisible,
      readOnly: model.readOnly,
    });
  },

  onSearch(event) {
    this.binding.onSearch(event.detail.value);
  },

  onSelectSection(event) {
    this.binding.onSelectSection(event.currentTarget.dataset.sectionId);
  },

  onToggle(event) {
    this.binding.onToggle(event.currentTarget.dataset.settingId, Boolean(event.detail.value));
    this.onPreferenceChanged();
  },

  onPickOption(event) {
    const settingId = event.currentTarget.dataset.settingId;
    const row = this.findRow(settingId);
    const option = row && row.options ? row.options[Number(event.detail.value)] : undefined;
    if (!option) return;
    this.binding.onChoice(settingId, option.value);
    this.onPreferenceChanged();
  },

  onSliderChange(event) {
    this.binding.onInput(event.currentTarget.dataset.settingId, event.detail.value);
  },

  onActionTap(event) {
    const settingId = event.currentTarget.dataset.settingId;
    this.handleAction(settingId);
  },

  handleAction(settingId) {
    switch (settingId) {
      case "session.sign-out":
        this.settingsRuntime.save().finally(() => {
          runtime.clearAgentsMpSessionTokens();
          wx.reLaunch({ url: "/pages/conversation/index" });
        });
        return;
      case "storage.clear-cache":
        wx.clearStorageSync();
        wx.showToast({ title: this.copy.saved, icon: "none" });
        return;
      case "advanced.reset":
        void this.settingsRuntime.reset();
        return;
      default:
        return;
    }
  },

  onPreferenceChanged() {
    this.applyShellPreferences();
    this.setData({ t: buildCopy() });
  },

  onSave() {
    void this.settingsRuntime.save().then(() => {
      this.applyShellPreferences();
      wx.showToast({ title: this.copy.saved, icon: "none" });
    });
  },

  onDiscard() {
    this.binding.onDiscard();
  },

  onBack() {
    if (this.data.view === "detail") {
      this.binding.onBack();
      return;
    }
    if (getCurrentPages().length > 1) {
      wx.navigateBack();
      return;
    }
    wx.switchTab({ url: "/pages/conversation/index" });
  },

  findRow(settingId) {
    const rows = this.data.activeSection ? this.data.activeSection.rows : [];
    return rows.find((row) => row.settingId === settingId) || null;
  },
});
