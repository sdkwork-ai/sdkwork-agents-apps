import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import {
  isAppSdkSessionAuthenticated,
  SDKWORK_AGENTS_H5_SESSION_CHANGED_EVENT,
} from "@sdkwork/agents-h5-core/session";
import {
  createSdkworkIamH5AuthController,
  SdkworkIamH5AuthLoginSurface,
  type SdkworkIamH5AuthSession,
} from "@sdkwork/iam-h5-auth";

import { getAgentsH5IamRuntime } from "../bootstrap/iamRuntime";
import { getAgentsShellLocale } from "@sdkwork/agents-h5-shell";

interface AuthGateProps {
  children: ReactNode;
}

/**
 * Route guard for the H5 root.
 *
 * The unauthenticated state renders the **platform** IAM login surface
 * (`@sdkwork/iam-h5-auth`, wrapped by its locale provider) instead of an
 * application-built login form, so registration, verification-code recovery,
 * OAuth, and scan login stay owned by `sdkwork-iam`
 * (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 2).
 */
export function AuthGate({ children }: AuthGateProps) {
  const [authenticated, setAuthenticated] = useState(() => isAppSdkSessionAuthenticated());

  useEffect(() => {
    const sync = () => setAuthenticated(isAppSdkSessionAuthenticated());
    sync();
    window.addEventListener(SDKWORK_AGENTS_H5_SESSION_CHANGED_EVENT, sync);
    return () => window.removeEventListener(SDKWORK_AGENTS_H5_SESSION_CHANGED_EVENT, sync);
  }, []);

  const controller = useMemo(
    () => createSdkworkIamH5AuthController({ service: getAgentsH5IamRuntime().service }),
    [],
  );

  const handleAuthenticated = useCallback((_session: SdkworkIamH5AuthSession) => {
    setAuthenticated(isAppSdkSessionAuthenticated());
  }, []);

  if (!authenticated) {
    // The platform surface is a self-contained dark canvas
    // (`THEME_DARKMODE_SPEC.md` v2.2 `#151517`); the host frame must not flash a
    // light backdrop behind it.
    return (
    <div className="flex min-h-[100dvh] flex-col bg-[#151517]">
        <SdkworkIamH5AuthLoginSurface
          controller={controller}
          locale={getAgentsShellLocale()}
          onAuthenticated={handleAuthenticated}
        />
      </div>
    );
  }

  return <>{children}</>;
}
