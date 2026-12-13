/**
 * PC 设置中心 adapter (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3).
 *
 * Mounts the appbase PC settings center over the platform runtime and bridges
 * the application theme and commands. Feature packages never see a platform
 * settings package; this bootstrap-tier component is the only seam.
 *
 * Presentation: the workbench opens settings from the account entry in the
 * rail, so the center is hosted in `SettingsDialog` — a modal on the navy
 * scrim with one dialog header — instead of taking over the whole viewport.
 * The platform center keeps ownership of the catalog, navigation, rows, save
 * bar, and validation; this adapter contributes only the dialog shell, the
 * locale, the application commands, and the theme bridge.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { normalizeSdkworkLocale } from "@sdkwork/i18n-pc-react";

import type { SdkworkSettingsRuntime } from "@sdkwork/settings-core";
import {
  SdkworkSettingsCenter,
  SdkworkSettingsProvider,
} from "@sdkwork/settings-pc-react";

import { clearAppSdkSessionTokens } from "@sdkwork/agents-pc-core/session";
import { useTheme } from "@sdkwork/agents-pc-commons";

import { AGENTS_PAGE_IDS } from "../components/workbenchPages";
import { SettingsDialog } from "./SettingsDialog";
import "./settings-dialog.css";
import {
  AGENTS_PC_SETTINGS_QUERY,
  createAgentsPcSettingsCatalog,
  createAgentsPcSettingsRuntime,
  readAgentsPcPlatformSettingsValues,
} from "./agentsSettings";
import {
  AGENTS_PC_SETTINGS_LANGUAGE_ID,
  agentsI18nRuntimeConfig,
  persistAgentsPcLocalePreference,
} from "../i18n/runtime";

export interface AgentsSettingsCenterProps {
  onClose: () => void;
}

function resolveTheme(value: unknown): "light" | "dark" | "system" {
  return value === "light" || value === "dark" ? value : "system";
}

/** Clears application caches without touching the session or settings stores. */
function clearApplicationCaches(): void {
  try {
    const preservedPrefixes = ["sdkwork-agents-pc:session", "sdkwork.settings."];
    const removable: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key || preservedPrefixes.some((prefix) => key.startsWith(prefix))) continue;
      removable.push(key);
    }
    for (const key of removable) localStorage.removeItem(key);
  } catch {
    // A blocked storage surface leaves caches in place; the platform row reports.
  }
}

/**
 * Workbench settings modal.
 *
 * The platform center owns every value; this adapter links the platform
 * `appearance.theme` value to the application theme provider and performs the
 * application commands.
 */
export function AgentsSettingsCenter({ onClose }: AgentsSettingsCenterProps) {
  const { t, i18n } = useTranslation("settings");
  const { setTheme } = useTheme();
  const catalog = useMemo(() => createAgentsPcSettingsCatalog(), []);
  const [runtime, setRuntime] = useState<SdkworkSettingsRuntime | null>(null);

  const messages = useMemo(
    () => ({
      "agents.settings.session.title": t("sessionTitle"),
      "agents.settings.session.description": t("sessionDescription"),
      "agents.settings.session.signOut": t("sessionSignOut"),
    }),
    [t],
  );

  /**
   * The runtime is created inside the effect rather than memoized in render.
   *
   * A destroyed runtime cannot be revived, and React StrictMode releases the
   * first mount's effects before running them again: a memoized instance would
   * come back already destroyed and silently ignore every edit in development.
   * Creating and destroying it per effect run keeps the dialog live while still
   * releasing the store subscription and any pending auto-save on close. The
   * runtime boots with `autoLoad`, so no explicit load is needed; a failed load
   * is recovered by the center's own retry action.
   */
  useEffect(() => {
    const active = createAgentsPcSettingsRuntime(catalog);
    setRuntime(active);
    return () => active.destroy();
  }, [catalog]);

  useEffect(() => {
    if (!runtime) {
      return undefined;
    }
    const syncTheme = () => {
      setTheme(resolveTheme(runtime.getSnapshot().values["appearance.theme"]));
    };
    syncTheme();
    return runtime.subscribe(syncTheme);
  }, [runtime, setTheme]);

  /**
   * Bridges the platform `language.locale` value to the application runtime.
   *
   * The settings center owns the value; this adapter owns the app. A change is
   * persisted (platform value + boot fallback) and then reloads, so every
   * package — including the ones that resolve copy from the projected
   * `<html lang>` — boots in the chosen language.
   */
  useEffect(() => {
    if (!runtime) {
      return undefined;
    }
    let seeded = false;
    let switching = false;
    const currentLocale = normalizeSdkworkLocale(
      i18n.resolvedLanguage ?? i18n.language,
      agentsI18nRuntimeConfig,
    );
    const handleSnapshot = () => {
      const snapshot = runtime.getSnapshot();
      if (snapshot.status === "idle" || snapshot.status === "loading") {
        return;
      }
      if (!seeded) {
        // A first-time visitor has no stored language yet; mirror the locale
        // the app actually booted with so the select shows the truth.
        const storedLocale = readAgentsPcPlatformSettingsValues()[AGENTS_PC_SETTINGS_LANGUAGE_ID];
        if (typeof storedLocale !== "string" || !storedLocale) {
          runtime.update(AGENTS_PC_SETTINGS_LANGUAGE_ID, currentLocale);
          void runtime.save([AGENTS_PC_SETTINGS_LANGUAGE_ID]);
        }
        seeded = true;
        return;
      }
      const nextLocale = snapshot.values[AGENTS_PC_SETTINGS_LANGUAGE_ID];
      if (
        switching ||
        typeof nextLocale !== "string" ||
        normalizeSdkworkLocale(nextLocale, agentsI18nRuntimeConfig) === currentLocale
      ) {
        return;
      }
      switching = true;
      persistAgentsPcLocalePreference(nextLocale);
      // Persist before reloading: the boot path reads the platform setting.
      void runtime.save([AGENTS_PC_SETTINGS_LANGUAGE_ID]).finally(() => {
        window.location.reload();
      });
    };
    const unsubscribe = runtime.subscribe(handleSnapshot);
    handleSnapshot();
    return unsubscribe;
  }, [i18n, runtime]);

  const handleAction = useCallback(
    (settingId: string) => {
      switch (settingId) {
        case "session.sign-out":
          clearAppSdkSessionTokens();
          window.location.reload();
          return;
        case "storage.clear-cache":
          clearApplicationCaches();
          return;
        case "advanced.reset":
          void runtime?.reset();
          return;
        case "about.terms":
          window.open("https://sdkwork.com/terms", "_blank", "noopener");
          return;
        case "about.privacy-policy":
          window.open("https://sdkwork.com/privacy", "_blank", "noopener");
          return;
        default:
          return;
      }
    },
    [runtime],
  );

  return (
    <SettingsDialog
      closeLabel={t("centerClose")}
      description={t("centerDescription")}
      onClose={onClose}
      pageId={AGENTS_PAGE_IDS.settingsIndex}
      title={t("centerTitle")}
    >
      {runtime ? (
        <SdkworkSettingsProvider
          catalog={catalog}
          locale={i18n.language}
          messageOverrides={messages}
          onAction={handleAction}
          platform="pc-react"
          runtime={runtime}
          scope={AGENTS_PC_SETTINGS_QUERY.scope}
        >
          <SdkworkSettingsCenter />
        </SdkworkSettingsProvider>
      ) : null}
    </SettingsDialog>
  );
}
