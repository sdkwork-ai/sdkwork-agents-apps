/**
 * 设置中心 route adapter (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3).
 *
 * Mounts the appbase mobile settings center over the platform runtime and
 * bridges application commands and the app theme. The route itself is still
 * declared by the settings capability package; this adapter is the only place
 * that knows about a platform settings package.
 */

import { useCallback, useEffect, useMemo } from "react";

import {
  SdkworkMobileSettingsProvider,
  SdkworkSettingsMobile,
} from "@sdkwork/settings-mobile-react";
import "@sdkwork/settings-mobile-react/styles.css";

import { clearAppSdkSessionTokens } from "@sdkwork/agents-h5-core/session";
import { translateAgentsSettingsText } from "@sdkwork/agents-h5-settings";
import { normalizeAgentsShellLocale } from "@sdkwork/agents-h5-shell";

import {
  applyAgentsH5ThemeMode,
  type AgentsH5ThemeMode,
} from "../bootstrap/theme";
import { setAgentsH5LocalePreference } from "../bootstrap/i18n";
import {
  AGENTS_H5_SETTINGS_QUERY,
  AGENTS_H5_SETTINGS_LANGUAGE_ID,
  createAgentsH5SettingsCatalog,
  createAgentsH5SettingsRuntime,
  readAgentsH5PlatformSettingsValues,
} from "./agentsSettings";

/** Locales the platform settings message catalog resolves. */
type SettingsLocale = "zh-CN" | "en-US";

export interface AgentsSettingsCenterProps {
  locale: SettingsLocale;
  onBack?: () => void;
  onOpenProfile?: () => void;
}

function resolveThemeMode(value: unknown): AgentsH5ThemeMode {
  return value === "light" || value === "dark" ? value : "system";
}

/** Clears application caches without touching the session or settings stores. */
function clearApplicationCaches(): void {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return;
    const preservedPrefixes = ["sdkwork-agents-h5:session", "sdkwork.settings."];
    const removable: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (!key) continue;
      if (preservedPrefixes.some((prefix) => key.startsWith(prefix))) continue;
      removable.push(key);
    }
    for (const key of removable) storage.removeItem(key);
  } catch {
    // A blocked storage surface leaves caches in place; the platform row still reports.
  }
}

/**
 * The application's 设置中心.
 *
 * Renders the platform center; every value change is owned by the platform
 * runtime, and this adapter only links the platform `appearance.theme` value to
 * the application theme root and performs the application commands.
 */
export function AgentsSettingsCenter({
  locale,
  onBack,
  onOpenProfile,
}: AgentsSettingsCenterProps) {
  const catalog = useMemo(() => createAgentsH5SettingsCatalog(), []);
  const runtime = useMemo(() => createAgentsH5SettingsRuntime(catalog), [catalog]);
  const messages = useMemo(
    () => ({
      "agents.settings.signOut.section": translateAgentsSettingsText(
        "agents.settings.signOut.section",
      ),
      "agents.settings.signOut.section.description": translateAgentsSettingsText(
        "agents.settings.signOut.section.description",
      ),
      "agents.settings.signOut": translateAgentsSettingsText("agents.settings.signOut"),
    }),
    [],
  );

  useEffect(() => {
    let disposed = false;
    let seeded = false;
    let switching = false;
    const currentLocale = normalizeAgentsShellLocale(locale);
    const handleSnapshot = () => {
      if (disposed) {
        return;
      }
      const snapshot = runtime.getSnapshot();
      if (snapshot.status === "idle" || snapshot.status === "loading") {
        return;
      }
      if (!seeded) {
        // A first-time visitor has no stored language yet; mirror the locale
        // the app actually booted with so the select shows the truth.
        const storedLocale = readAgentsH5PlatformSettingsValues()[AGENTS_H5_SETTINGS_LANGUAGE_ID];
        if (typeof storedLocale !== "string" || !storedLocale) {
          runtime.update(AGENTS_H5_SETTINGS_LANGUAGE_ID, currentLocale);
          void runtime.save([AGENTS_H5_SETTINGS_LANGUAGE_ID]);
        }
        seeded = true;
        return;
      }
      const nextLocale = snapshot.values[AGENTS_H5_SETTINGS_LANGUAGE_ID];
      if (
        switching ||
        typeof nextLocale !== "string" ||
        normalizeAgentsShellLocale(nextLocale) === currentLocale
      ) {
        return;
      }
      switching = true;
      // Persist before reloading: boot reads the local preference.
      setAgentsH5LocalePreference(nextLocale);
      void runtime
        .save([AGENTS_H5_SETTINGS_LANGUAGE_ID])
        .finally(() => globalThis.location?.reload());
    };
    const unsubscribe = runtime.subscribe(handleSnapshot);
    // The runtime auto-loads on construction; seed once it is ready.
    handleSnapshot();
    return () => {
      disposed = true;
      unsubscribe();
      runtime.destroy();
    };
  }, [locale, runtime]);

  useEffect(() => {
    const syncTheme = () => {
      const snapshot = runtime.getSnapshot();
      applyAgentsH5ThemeMode(resolveThemeMode(snapshot.values["appearance.theme"]));
    };
    syncTheme();
    return runtime.subscribe(syncTheme);
  }, [runtime]);

  const handleAction = useCallback(
    (settingId: string) => {
      switch (settingId) {
        case "session.sign-out":
          clearAppSdkSessionTokens();
          globalThis.location?.reload();
          return;
        case "account.profile":
          onOpenProfile?.();
          return;
        case "storage.clear-cache":
          clearApplicationCaches();
          return;
        case "advanced.reset":
          void runtime.reset();
          return;
        case "about.terms":
          globalThis.open?.("https://sdkwork.com/terms", "_blank", "noopener");
          return;
        case "about.privacy-policy":
          globalThis.open?.("https://sdkwork.com/privacy", "_blank", "noopener");
          return;
        default:
          return;
      }
    },
    [onOpenProfile, runtime],
  );

  return (
    // The platform center fills the route viewport and owns the only scroller
    // (`.sdk-mobile-settings__body`), so the shell never scrolls and no scrollbar
    // is visible on a phone (`APP_MOBILE_REACT_UI_SPEC.md` mobile layout rules).
    <div className="flex min-h-0 flex-1 flex-col">
      <SdkworkMobileSettingsProvider
        catalog={catalog}
        locale={locale}
        messageOverrides={messages}
        onAction={(settingId) => handleAction(settingId)}
        platform="mobile-react"
        runtime={runtime}
        scope={AGENTS_H5_SETTINGS_QUERY.scope}
      >
        <SdkworkSettingsMobile
          {...(onBack ? { onBack } : {})}
          title={translateAgentsSettingsText("agents.settings.title")}
        />
      </SdkworkMobileSettingsProvider>
    </div>
  );
}
