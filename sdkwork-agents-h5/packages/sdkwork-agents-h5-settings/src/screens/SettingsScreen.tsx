/**
 * @deprecated Replaced by the appbase platform settings center.
 *
 * The 设置中心 is rendered by the shell adapter
 * (`apps/sdkwork-agents-h5/src/settings/AgentsSettingsCenter.tsx`) over
 * `@sdkwork/settings-mobile-react` and the extended platform catalog
 * (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3). That adapter is the
 * only place that knows platform settings packages; this capability package owns
 * no settings engine, no storage key, and no platform import.
 *
 * This module keeps only the historical export so the tracked file can be
 * removed in a reviewed cleanup. It renders nothing and owns no state. Do not add
 * rows, controls, storage keys, or platform imports here.
 */

export interface SettingsScreenProps {
  onBack?: () => void;
  backLabel?: string;
  className?: string;
}

/** Deprecated no-op surface; the platform settings center replaced it. */
export function SettingsScreen(_props: SettingsScreenProps): null {
  return null;
}
