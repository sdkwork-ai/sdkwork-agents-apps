/**
 * Host-projected locale for the shared core enums.
 *
 * The application root projects the active language onto `<html lang>`
 * (`I18N_SPEC.md` section 7). Core owns this tiny reader instead of depending on
 * a feature package: `@sdkwork/agents-pc-commons` already depends on core, so
 * importing its helper back would create a package cycle.
 */

export type AgentsPcCoreI18nLocale = "zh-CN" | "en-US";

export type AgentsPcCoreMessageTable = Readonly<Record<string, string>>;

/** Normalizes a BCP 47 tag onto the two locales this client authors. */
export function resolveAgentsPcCoreI18nLocale(
  tag?: string | null,
): AgentsPcCoreI18nLocale {
  const value =
    typeof tag === "string" && tag.trim()
      ? tag
      : typeof document !== "undefined"
        ? document.documentElement.lang
        : "";
  return value.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

/** The locale the host currently projects for this client. */
export function getAgentsPcCoreI18nLocale(): AgentsPcCoreI18nLocale {
  return resolveAgentsPcCoreI18nLocale();
}

/** Resolves one key from a core table, falling back to `zh-CN` then the key. */
export function translateAgentsPcCoreMessage(
  tables: Readonly<Record<AgentsPcCoreI18nLocale, AgentsPcCoreMessageTable>>,
  key: string,
  params?: Readonly<Record<string, string | number>>,
): string {
  const locale = getAgentsPcCoreI18nLocale();
  const template = tables[locale]?.[key] ?? tables["zh-CN"]?.[key] ?? key;
  if (!params) {
    return template;
  }
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
    template,
  );
}
