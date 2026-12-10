/**
 * Synchronous reader for the platform settings snapshot.
 *
 * The appbase settings store persists one envelope per query under
 * `sdkwork.settings.v1:<appId>:<scope>:<tenant>:<user>:<namespace>`
 * (`@sdkwork/settings-core` `createSdkworkSettingsStorageKey`). Launch-time
 * consumers (window chrome, locale injection) cannot await the async runtime, so
 * they read the same envelope directly — one source of truth, no second store
 * (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3).
 */

/** Application id used in the platform settings storage key. */
export const AGENTS_MP_PLATFORM_SETTINGS_APP_ID = "sdkwork-agents";

const PLATFORM_SETTINGS_KEY_PREFIX = "sdkwork.settings.v1";

interface StorageHost {
  getStorageSync?: (key: string) => unknown;
  setStorageSync?: (key: string, value: unknown) => void;
  removeStorageSync?: (key: string) => void;
}

function host(): StorageHost | undefined {
  return (globalThis as { wx?: StorageHost }).wx;
}

/** The literal key the platform store writes for the app's user settings. */
export function agentsMpPlatformSettingsStorageKey(appId = AGENTS_MP_PLATFORM_SETTINGS_APP_ID): string {
  return [PLATFORM_SETTINGS_KEY_PREFIX, encodeURIComponent(appId), "user", "-", "-", "default"].join(":");
}

/** Reads the stored platform values, or an empty object when absent/unreadable. */
export function readAgentsMpPlatformSettingsValues(
  appId = AGENTS_MP_PLATFORM_SETTINGS_APP_ID,
  storage: Pick<StorageHost, "getStorageSync"> | undefined = host(),
): Readonly<Record<string, unknown>> {
  try {
    const raw = storage?.getStorageSync?.(agentsMpPlatformSettingsStorageKey(appId));
    const text = typeof raw === "string" ? raw : null;
    if (!text) return {};
    const parsed = JSON.parse(text) as {
      schemaVersion?: unknown;
      values?: unknown;
    } | null;
    if (!parsed || parsed.schemaVersion !== 1 || !parsed.values || typeof parsed.values !== "object") {
      return {};
    }
    return parsed.values as Readonly<Record<string, unknown>>;
  } catch {
    return {};
  }
}

/** Reads one platform setting value, or `undefined` when unset/unreadable. */
export function readAgentsMpPlatformSettingValue(settingId: string): unknown {
  return readAgentsMpPlatformSettingsValues()[settingId];
}
