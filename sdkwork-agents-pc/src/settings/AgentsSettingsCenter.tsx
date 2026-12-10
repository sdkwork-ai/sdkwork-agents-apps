/**
 * PC 设置中心 adapter (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3).
 *
 * Mounts the appbase PC settings center over the platform runtime and bridges
 * the application theme and commands. Feature packages never see a platform
 * settings package; this bootstrap-tier component is the only seam.
 */

import { useCallback, useEffect, useMemo } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

import {
  SdkworkSettingsCenter,
  SdkworkSettingsProvider,
} from "@sdkwork/settings-pc-react";

import { clearAppSdkSessionTokens } from "@sdkwork/agents-pc-core/session";
import { useTheme } from "@sdkwork/agents-pc-commons";

import {
  AGENTS_PC_SETTINGS_QUERY,
  createAgentsPcSettingsCatalog,
  createAgentsPcSettingsRuntime,
} from "./agentsSettings";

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
 * Full-screen workbench settings surface.
 *
 * The platform center owns every value; this adapter links the platform
 * `appearance.theme` value to the application theme provider and performs the
 * application commands.
 */
export function AgentsSettingsCenter({ onClose }: AgentsSettingsCenterProps) {
  const { t, i18n } = useTranslation();
  const { setTheme } = useTheme();
  const catalog = useMemo(() => createAgentsPcSettingsCatalog(), []);
  const runtime = useMemo(() => createAgentsPcSettingsRuntime(catalog), [catalog]);

  const messages = useMemo(
    () => ({
      "agents.settings.session.title": t("settings.session.title", "会话"),
      "agents.settings.session.description": t(
        "settings.session.description",
        "当前设备上的登录会话",
      ),
      "agents.settings.session.signOut": t("settings.session.signOut", "退出登录"),
    }),
    [t],
  );

  useEffect(() => {
    void runtime.load();
    return () => runtime.destroy();
  }, [runtime]);

  useEffect(() => {
    const syncTheme = () => {
      setTheme(resolveTheme(runtime.getSnapshot().values["appearance.theme"]));
    };
    syncTheme();
    return runtime.subscribe(syncTheme);
  }, [runtime, setTheme]);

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
          void runtime.reset();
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
    <div
      className="fixed inset-0 z-[9999] flex h-[100dvh] w-full flex-col bg-[var(--ag-color-background,#F4F7FC)]"
      role="dialog"
      aria-modal="true"
      aria-label={t("settings.center.title", "设置")}
      data-page-id="app.agents.settings.index"
    >
      <div className="flex items-center justify-between border-b border-transparent bg-[var(--ag-color-surface,#FFFFFF)] px-6 py-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--ag-color-text-primary,#0A1B3D)]">
            {t("settings.center.title", "设置")}
          </h2>
          <p className="text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">
            {t("settings.center.description", "管理账户、偏好与应用行为。")}
          </p>
        </div>
        <button
          type="button"
          aria-label={t("common.close", "关闭")}
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ag-color-icon-default,#5B6B88)] transition-colors hover:bg-[var(--ag-color-surface-muted,#EAF1FB)]"
        >
          <X size={18} aria-hidden />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <SdkworkSettingsProvider
          catalog={catalog}
          locale={i18n.language}
          messageOverrides={messages}
          onAction={(settingId) => handleAction(settingId)}
          platform="pc-react"
          runtime={runtime}
          scope={AGENTS_PC_SETTINGS_QUERY.scope}
        >
          <SdkworkSettingsCenter
            onBack={onClose}
            title={t("settings.center.title", "设置")}
          />
        </SdkworkSettingsProvider>
      </div>
    </div>
  );
}
