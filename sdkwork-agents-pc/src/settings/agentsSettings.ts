/**
 * Application settings composition for the PC workbench
 * (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3).
 *
 * The platform owns the catalog, layered values, validation, storage keys, and
 * the PC settings center. This module only extends the platform default catalog
 * with the application's session section and builds the runtime over the
 * platform browser store. It is bootstrap-tier code; feature packages never
 * import a platform settings package.
 */

import {
  createDefaultSdkworkSettingsCatalog,
  createSdkworkSettingsCatalog,
  createSdkworkBrowserSettingsStore,
  createSdkworkSettingsRuntime,
  SdkworkMemorySettingsStore,
  type SdkworkSettingsCatalog,
  type SdkworkSettingsQuery,
  type SdkworkSettingsRuntime,
} from "@sdkwork/settings-core";

/** Stable application id used in the platform settings storage key. */
export const AGENTS_PC_SETTINGS_APP_ID = "sdkwork-agents";

/** The runtime query the PC settings center reads and writes through. */
export const AGENTS_PC_SETTINGS_QUERY: SdkworkSettingsQuery = Object.freeze({
  appId: AGENTS_PC_SETTINGS_APP_ID,
  scope: "user",
});

/**
 * App catalog = platform defaults + one application section.
 *
 * Theme, language, appearance, notifications, privacy, storage, advanced, and
 * about all come from the platform catalog unchanged; the session section exists
 * because signing out is an application command the app performs on action.
 */
export function createAgentsPcSettingsCatalog(): SdkworkSettingsCatalog {
  const base = createDefaultSdkworkSettingsCatalog({
    extraSections: [
      {
        id: "session",
        groupId: "account",
        icon: "logout",
        order: 90,
        titleKey: "agents.settings.session.title",
        descriptionKey: "agents.settings.session.description",
      },
    ],
    extraSettings: [
      {
        id: "session.sign-out",
        sectionId: "session",
        kind: "action",
        scope: "user",
        defaultValue: null,
        order: 10,
        saveMode: "manual",
        titleKey: "agents.settings.session.signOut",
        metadata: { action: "sign-out" },
      },
    ],
  });
  // The client authors zh-CN and en-US only; offering ja-JP / ko-KR in the
  // language picker would reload into a locale the app cannot render.
  return createSdkworkSettingsCatalog({
    groups: base.groups,
    sections: base.sections,
    settings: base.settings.map((setting) =>
      setting.id === "language.locale"
        ? {
            ...setting,
            options: [
              { value: "zh-CN", label: "简体中文" },
              { value: "en-US", label: "English (US)" },
            ],
          }
        : setting,
    ),
  });
}

/** Creates the platform runtime over the browser store (memory fallback off-browser). */
export function createAgentsPcSettingsRuntime(
  catalog: SdkworkSettingsCatalog = createAgentsPcSettingsCatalog(),
): SdkworkSettingsRuntime {
  const store = createSdkworkBrowserSettingsStore() ?? new SdkworkMemorySettingsStore();
  return createSdkworkSettingsRuntime({
    catalog,
    query: AGENTS_PC_SETTINGS_QUERY,
    store,
    autoLoad: true,
  });
}

/** Platform setting that owns the application color mode. */
export const AGENTS_PC_SETTINGS_THEME_ID = "appearance.theme";

/**
 * Synchronous read of the persisted platform values.
 *
 * Boot consumers (theme provider) cannot await the runtime, so they read the
 * same platform envelope (`sdkwork.settings.v1:<appId>:<scope>:...`) directly —
 * one authority, no second preference store.
 */
export function readAgentsPcPlatformSettingsValues(): Readonly<Record<string, unknown>> {
  try {
    const key = [
      "sdkwork.settings.v1",
      encodeURIComponent(AGENTS_PC_SETTINGS_APP_ID),
      AGENTS_PC_SETTINGS_QUERY.scope,
      "-",
      "-",
      "default",
    ].join(":");
    const raw = globalThis.localStorage?.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { schemaVersion?: unknown; values?: unknown } | null;
    if (!parsed || parsed.schemaVersion !== 1 || !parsed.values || typeof parsed.values !== "object") {
      return {};
    }
    return parsed.values as Readonly<Record<string, unknown>>;
  } catch {
    return {};
  }
}

/** Resolves the persisted platform color mode, defaulting to `system`. */
export function resolveAgentsPcThemeMode(): "light" | "dark" | "system" {
  const value = readAgentsPcPlatformSettingsValues()[AGENTS_PC_SETTINGS_THEME_ID];
  return value === "light" || value === "dark" ? value : "system";
}
