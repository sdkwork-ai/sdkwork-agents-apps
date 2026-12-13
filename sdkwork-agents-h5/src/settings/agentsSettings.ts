/**
 * Application settings composition (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md`).
 *
 * The platform owns the settings engine: catalog resolution, layered values,
 * validation, storage keys, and the mobile renderer. This module only extends
 * the platform default catalog with the application's own entries and builds
 * the runtime over the platform browser store. It is bootstrap-tier code; no
 * capability package imports the platform settings packages directly.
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
export const AGENTS_H5_SETTINGS_APP_ID = "sdkwork-agents";

/** The runtime query the mobile renderer reads and writes through. */
export const AGENTS_H5_SETTINGS_QUERY: SdkworkSettingsQuery = Object.freeze({
  appId: AGENTS_H5_SETTINGS_APP_ID,
  scope: "user",
});

/**
 * App catalog = platform defaults + one application section.
 *
 * The session section exists because signing out is an application command, not
 * platform copy: the platform renders the row and this app performs it through
 * `onAction`. Theme, language, appearance, storage, privacy, notifications, and
 * about all come from the platform catalog unchanged.
 */
export function createAgentsH5SettingsCatalog(): SdkworkSettingsCatalog {
  const base = createDefaultSdkworkSettingsCatalog({
    extraSections: [
      {
        id: "session",
        groupId: "account",
        icon: "logout",
        order: 90,
        titleKey: "agents.settings.signOut.section",
        descriptionKey: "agents.settings.signOut.section.description",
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
        titleKey: "agents.settings.signOut",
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

/** Creates the platform runtime over browser storage (memory fallback off-browser). */
export function createAgentsH5SettingsRuntime(
  catalog: SdkworkSettingsCatalog = createAgentsH5SettingsCatalog(),
): SdkworkSettingsRuntime {
  const store = createSdkworkBrowserSettingsStore() ?? new SdkworkMemorySettingsStore();
  return createSdkworkSettingsRuntime({
    catalog,
    query: AGENTS_H5_SETTINGS_QUERY,
    store,
    autoLoad: true,
  });
}

/** Platform setting that owns the interface language. */
export const AGENTS_H5_SETTINGS_LANGUAGE_ID = "language.locale";

/**
 * Synchronous read of the persisted platform values.
 *
 * The locale switch needs the stored language before the async runtime has
 * loaded (boot) and to decide whether the value was ever persisted. It reads the
 * same platform envelope (`sdkwork.settings.v1:<appId>:<scope>:...`) the store
 * writes — one authority, no second preference store.
 */
export function readAgentsH5PlatformSettingsValues(): Readonly<Record<string, unknown>> {
  try {
    const key = [
      "sdkwork.settings.v1",
      encodeURIComponent(AGENTS_H5_SETTINGS_APP_ID),
      AGENTS_H5_SETTINGS_QUERY.scope,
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
