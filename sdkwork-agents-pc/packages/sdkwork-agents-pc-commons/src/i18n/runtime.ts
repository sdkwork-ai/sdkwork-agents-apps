/**
 * Host-projected locale for reusable PC packages.
 *
 * The application root owns locale selection and projects the active language
 * onto `<html lang>` (`main.tsx` → `SdkworkI18nProvider` with
 * `syncDocumentLanguage`). Packages that ship lightweight copy tables resolve
 * the same projection here instead of parsing `navigator.language` themselves,
 * which keeps one language source for the whole client and lets a package stay
 * usable from a host that owns its own i18n provider.
 */

export type AgentsPcI18nLocale = "zh-CN" | "en-US";

export type AgentsPcMessageTable = Readonly<Record<string, string>>;

/** Normalizes a BCP 47 tag onto the two locales this client authors. */
export function resolveAgentsPcI18nLocale(tag?: string | null): AgentsPcI18nLocale {
  const value =
    typeof tag === "string" && tag.trim()
      ? tag
      : typeof document !== "undefined"
        ? document.documentElement.lang
        : "";
  return value.toLowerCase().startsWith("en") ? "en-US" : "zh-CN";
}

/** The locale the host currently projects for this client. */
export function getAgentsPcI18nLocale(): AgentsPcI18nLocale {
  return resolveAgentsPcI18nLocale();
}

/** Resolves one key from a package table, falling back to `zh-CN` then the key. */
export function translateAgentsPcText(
  tables: Readonly<Record<AgentsPcI18nLocale, AgentsPcMessageTable>>,
  key: string,
  params?: Readonly<Record<string, string | number>>,
): string {
  const locale = getAgentsPcI18nLocale();
  const template = tables[locale]?.[key] ?? tables["zh-CN"]?.[key] ?? key;
  if (!params) {
    return template;
  }
  return Object.entries(params).reduce(
    (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
    template,
  );
}
