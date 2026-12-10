/**
 * Mini program settings composition (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md`).
 *
 * The platform owns the catalog, runtime, validation, storage keys, and the
 * WeChat projection. This bootstrap module only builds them over the host
 * storage adapter and links the platform `appearance.theme` / `language.locale`
 * values to the application's theme class and locale boundary. It is bundle
 * code: pages never import a platform settings package directly.
 */

import {
  createDefaultSdkworkSettingsCatalog,
  createSdkworkSettingsRuntime,
  SdkworkBrowserSettingsStore,
  type SdkworkSettingsCatalog,
  type SdkworkSettingsQuery,
  type SdkworkSettingsRuntime,
  type SdkworkStorageLike,
} from "@sdkwork/settings-core";
import {
  createSdkworkMiniProgramSettingsBinding,
  type SdkworkMiniProgramSettingsBinding,
  type SdkworkMiniProgramSettingsModel,
} from "@sdkwork/settings-mini-program";

/** Stable application id used in the platform settings storage key. */
export const AGENTS_MP_SETTINGS_APP_ID = "sdkwork-agents";

/** Platform setting ids the host applies to the app shell. */
export const AGENTS_MP_SETTINGS_THEME_ID = "appearance.theme";
export const AGENTS_MP_SETTINGS_LOCALE_ID = "language.locale";

/** WeChat synchronous storage adapter implementing the platform store port. */
export interface AgentsMpStorageAdapter {
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, value: unknown): void;
  removeStorageSync(key: string): void;
}

function normalizeStorageValue(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value === undefined || value === null) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

/** Builds a `SdkworkStorageLike` over the WeChat synchronous storage API. */
export function createAgentsMpSettingsStorage(host: AgentsMpStorageAdapter): SdkworkStorageLike {
  return {
    getItem(key: string): string | null {
      return normalizeStorageValue(host.getStorageSync(key));
    },
    removeItem(key: string): void {
      host.removeStorageSync(key);
    },
    setItem(key: string, value: string): void {
      host.setStorageSync(key, value);
    },
  };
}

/** App catalog = platform defaults + one application session section. */
export function createAgentsMpSettingsCatalog(): SdkworkSettingsCatalog {
  return createDefaultSdkworkSettingsCatalog({
    extraSections: [
      {
        id: "session",
        groupId: "account",
        icon: "logout",
        order: 90,
        titleKey: "agents.settings.session",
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
        titleKey: "agents.settings.signOut",
        metadata: { action: "sign-out" },
      },
    ],
  });
}

/** Creates the platform runtime over the host storage adapter. */
export function createAgentsMpSettingsRuntime(storage: SdkworkStorageLike): SdkworkSettingsRuntime {
  const query: SdkworkSettingsQuery = { appId: AGENTS_MP_SETTINGS_APP_ID, scope: "user" };
  return createSdkworkSettingsRuntime({
    catalog: createAgentsMpSettingsCatalog(),
    query,
    store: new SdkworkBrowserSettingsStore(storage),
    autoLoad: true,
  });
}

/** Creates the headless projection binding the settings page forwards intents to. */
export function createAgentsMpSettingsBinding(
  runtime: SdkworkSettingsRuntime,
  options: {
    catalog: SdkworkSettingsCatalog;
    locale: string;
    messageOverrides?: Readonly<Record<string, string>>;
  },
): SdkworkMiniProgramSettingsBinding {
  return createSdkworkMiniProgramSettingsBinding(runtime, {
    catalog: options.catalog,
    locale: options.locale,
    ...(options.messageOverrides ? { messageOverrides: options.messageOverrides } : {}),
    view: "list",
  });
}

/** Reads the platform values the host shell applies (theme + locale). */
export function readAgentsMpSettingsShellValues(
  runtime: SdkworkSettingsRuntime,
): { locale: string; theme: string } {
  const values = runtime.getSnapshot().values;
  const theme = values[AGENTS_MP_SETTINGS_THEME_ID];
  const locale = values[AGENTS_MP_SETTINGS_LOCALE_ID];
  return {
    theme: theme === "light" || theme === "dark" ? theme : "system",
    locale: locale === "en-US" ? "en-US" : "zh-CN",
  };
}

/** Re-exports the projected model type for the page's data contract. */
export type AgentsMpSettingsModel = SdkworkMiniProgramSettingsModel;
