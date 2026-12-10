/**
 * Host theme-mode injection for the H5 root.
 *
 * The light and dark token sets live in `index.css`; this module resolves the
 * stored preference and writes `data-theme` on the document element so the
 * matching token block applies. `system` is resolved by CSS
 * (`prefers-color-scheme`), not by JavaScript.
 *
 * The preference itself is NOT stored here: it is the platform settings value
 * `appearance.theme` owned by `@sdkwork/settings-core` and persisted under the
 * platform storage key (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3).
 * This module only reads that snapshot at boot and applies the resolved mode.
 */

import {
  createSdkworkBrowserSettingsStore,
  type SdkworkBrowserSettingsStore,
  type SdkworkSettingsQuery,
} from "@sdkwork/settings-core";

import { AGENTS_H5_SETTINGS_QUERY } from "../settings/agentsSettings";

export type AgentsH5ThemeMode = "system" | "light" | "dark";

/** The platform setting that owns the application color mode. */
export const AGENTS_H5_THEME_SETTING_ID = "appearance.theme";

export function normalizeAgentsH5ThemeMode(value: string | null | undefined): AgentsH5ThemeMode {
  return value === "light" || value === "dark" ? value : "system";
}

async function withSettingsStore<T>(
  run: (store: SdkworkBrowserSettingsStore, query: SdkworkSettingsQuery) => Promise<T>,
): Promise<T | undefined> {
  const store = createSdkworkBrowserSettingsStore();
  if (!store) return undefined;
  try {
    return await run(store, AGENTS_H5_SETTINGS_QUERY);
  } catch {
    return undefined;
  }
}

/**
 * Reads the platform theme value at boot.
 *
 * The browser store is async; boot applies `system` immediately and the
 * resolved platform value is applied once it resolves, so a stored dark mode
 * never flashes light on first paint.
 */
export function resolveAgentsH5ThemeMode(): AgentsH5ThemeMode {
  try {
    return readAgentsH5ThemeModeSnapshot();
  } catch {
    return "system";
  }
}

/** Synchronous read used for the first paint; mirrors the platform storage payload. */
function readAgentsH5ThemeModeSnapshot(): AgentsH5ThemeMode {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return "system";
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (!key || !key.startsWith("sdkwork.settings.v1:")) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { values?: Record<string, unknown> } | null;
      const value = parsed?.values?.[AGENTS_H5_THEME_SETTING_ID];
      if (typeof value === "string") return normalizeAgentsH5ThemeMode(value);
    }
  } catch {
    // A blocked or unreadable storage surface falls back to the platform default.
  }
  return "system";
}

/** Applies a mode to the document root without touching persistence. */
export function applyAgentsH5ThemeMode(mode: AgentsH5ThemeMode): void {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = mode;
  }
}

/** Applies the stored mode; called once before the app renders. */
export function applyAgentsH5ThemePreference(): AgentsH5ThemeMode {
  const mode = resolveAgentsH5ThemeMode();
  applyAgentsH5ThemeMode(mode);
  return mode;
}

/**
 * Persists and applies a new mode.
 *
 * Persistence goes through the platform settings store so the application never
 * keeps a second theme preference beside `appearance.theme`.
 */
export function setAgentsH5ThemePreference(mode: AgentsH5ThemeMode): void {
  applyAgentsH5ThemeMode(mode);
  void withSettingsStore(async (store, query) => {
    const snapshot = await store.load(query);
    await store.save({
      changedSettingIds: [AGENTS_H5_THEME_SETTING_ID],
      query,
      values: { ...(snapshot?.values ?? {}), [AGENTS_H5_THEME_SETTING_ID]: mode },
    });
  });
}
