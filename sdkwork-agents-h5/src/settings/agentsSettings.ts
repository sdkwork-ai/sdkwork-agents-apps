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
  return createDefaultSdkworkSettingsCatalog({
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
