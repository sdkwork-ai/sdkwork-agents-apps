import { useCallback, useEffect, useState } from "react";
import { Blocks, Search, X } from "lucide-react";

import { MobileScreenHeader, MobileStateView, cn } from "@sdkwork/agents-h5-commons";

import { translateAgentsSkillText as t } from "../i18n";
import { SkillService } from "../services/SkillService";
import type { SkillCard, SkillCategory } from "../types";

type ViewStatus = "loading" | "ready" | "empty" | "error" | "unavailable";

const PAGE_SIZE = 24;

export interface SkillBrowseScreenProps {
  onBack?: () => void;
  backLabel?: string;
  className?: string;
}

/** Skill discovery surface (`app.agents.skill.browse`). */
export function SkillBrowseScreen({ onBack, backLabel, className }: SkillBrowseScreenProps) {
  const [status, setStatus] = useState<ViewStatus>("loading");
  const [categories, setCategories] = useState<readonly SkillCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [items, setItems] = useState<SkillCard[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<SkillCard | null>(null);

  useEffect(() => {
    let active = true;
    void SkillService.listCategories().then((records) => {
      if (active) {
        setCategories(records);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(
    async (search: string, categoryCode: string | null, cursor?: string) => {
      setStatus("loading");
      try {
        const result = await SkillService.list({
          ...(search.trim() ? { query: search.trim() } : {}),
          ...(categoryCode ? { categoryCode } : {}),
          ...(cursor ? { cursor } : {}),
          pageSize: PAGE_SIZE,
        });
        if (result.availability === "unavailable") {
          setItems([]);
          setNextCursor(undefined);
          setStatus("unavailable");
          return;
        }
        setItems((previous) =>
          cursor ? [...previous, ...result.page.items] : [...result.page.items],
        );
        setNextCursor(result.page.nextCursor);
        setStatus(cursor || result.page.items.length > 0 ? "ready" : "empty");
      } catch {
        setItems([]);
        setNextCursor(undefined);
        setStatus("error");
      }
    },
    [],
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void load(query, activeCategory);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [query, activeCategory, load]);

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-1 flex-col overflow-hidden",
        "bg-[var(--color-bg-color,#F4F7FC)]",
        className,
      )}
    >
      <MobileScreenHeader
        title={t("agents.skill.title")}
        {...(onBack ? { onBack } : {})}
        {...(backLabel ? { backLabel } : {})}
      />

      <div className="shrink-0 px-4 pb-2 pt-3">
        <label className="flex items-center gap-2 rounded-xl bg-[var(--color-surface-color,#FFFFFF)] px-3 py-2">
          <Search size={16} aria-hidden className="text-[var(--color-text-sub,#5B6B88)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("agents.skill.searchPlaceholder")}
            aria-label={t("agents.skill.searchLabel")}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-[var(--color-text-main,#0A1B3D)] outline-none placeholder:text-[var(--color-text-tertiary,#8A97AD)]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("agents.skill.detailClose")}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-surface-muted,#EAF1FB)]"
            >
              <X size={13} aria-hidden />
            </button>
          ) : null}
        </label>
      </div>

      <div className="flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-3">
        <button
          type="button"
          onClick={() => setActiveCategory(null)}
          aria-pressed={activeCategory === null}
          className={cn(
            "shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors",
            activeCategory === null
              ? "bg-[var(--color-primary,#165DFF)] text-[var(--color-primary-on,#FFFFFF)]"
              : "bg-[var(--color-surface-color,#FFFFFF)] text-[var(--color-text-sub,#5B6B88)]",
          )}
        >
          {t("agents.skill.allCategories")}
        </button>
        {categories.map((category) => (
          <button
            key={category.code}
            type="button"
            onClick={() => setActiveCategory(category.code)}
            aria-pressed={activeCategory === category.code}
            className={cn(
              "shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors",
              activeCategory === category.code
                ? "bg-[var(--color-primary,#165DFF)] text-[var(--color-primary-on,#FFFFFF)]"
                : "bg-[var(--color-surface-color,#FFFFFF)] text-[var(--color-text-sub,#5B6B88)]",
            )}
          >
            {category.name}
          </button>
        ))}
      </div>

      {status === "ready" ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <ul className="flex flex-col gap-2">
            {items.map((skill) => (
              <li key={skill.id}>
                <button
                  type="button"
                  onClick={() => setDetail(skill)}
                  aria-label={`${t("agents.skill.openHint")}: ${skill.name}`}
                  className="flex w-full items-start gap-3 rounded-2xl bg-[var(--color-surface-color,#FFFFFF)] p-4 text-left"
                >
                  <span
                    aria-hidden
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-subtle,#E8F0FF)] text-[var(--color-primary,#165DFF)]"
                  >
                    <Blocks size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-[var(--color-text-main,#0A1B3D)]">
                      {skill.name}
                    </span>
                    <span className="mt-1 line-clamp-2 block text-[12px] leading-5 text-[var(--color-text-sub,#5B6B88)]">
                      {skill.summary}
                    </span>
                    {typeof skill.installCount === "number" ? (
                      <span className="mt-1 block text-[11px] text-[var(--color-text-tertiary,#8A97AD)]">
                        {t("agents.skill.installCount", {
                          count: new Intl.NumberFormat().format(skill.installCount),
                        })}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {nextCursor ? (
            <button
              type="button"
              onClick={() => void load(query, activeCategory, nextCursor)}
              className="mt-3 w-full rounded-xl bg-[var(--color-surface-color,#FFFFFF)] py-2.5 text-[13px] font-medium text-[var(--color-primary,#165DFF)]"
            >
              {t("agents.skill.loadMore")}
            </button>
          ) : null}
        </div>
      ) : (
        <MobileStateView
          kind={status}
          message={t(
            status === "loading"
              ? "agents.skill.loading"
              : status === "empty"
                ? "agents.skill.empty"
                : status === "error"
                  ? "agents.skill.loadFailed"
                  : "agents.skill.unavailable",
          )}
          {...(status === "loading"
            ? {}
            : { retryLabel: t("agents.skill.retry"), onRetry: () => void load(query, activeCategory) })}
        />
      )}

      {detail ? (
        <div className="absolute inset-0 z-30 flex flex-col justify-end bg-[var(--color-scrim,rgba(10,27,61,0.45))]">
          <button
            type="button"
            aria-label={t("agents.skill.detailClose")}
            onClick={() => setDetail(null)}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <div className="relative max-h-[80%] overflow-y-auto rounded-t-3xl bg-[var(--color-surface-color,#FFFFFF)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-[17px] font-semibold text-[var(--color-text-main,#0A1B3D)]">
                  {detail.name}
                </h2>
                {detail.version ? (
                  <p className="mt-0.5 text-[12px] text-[var(--color-text-tertiary,#8A97AD)]">
                    {t("agents.skill.version", { version: detail.version })}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                aria-label={t("agents.skill.detailClose")}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted,#EAF1FB)]"
              >
                <X size={16} aria-hidden />
              </button>
            </div>
            <p className="whitespace-pre-wrap text-[13px] leading-6 text-[var(--color-text-main,#0A1B3D)]">
              {detail.description || detail.summary}
            </p>
            {detail.tags.length > 0 ? (
              <div className="mt-3">
                <p className="mb-1 text-[11px] uppercase tracking-wide text-[var(--color-text-tertiary,#8A97AD)]">
                  {t("agents.skill.tagsLabel")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {detail.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[var(--color-surface-muted,#EAF1FB)] px-2 py-0.5 text-[11px] text-[var(--color-text-sub,#5B6B88)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {typeof detail.installCount === "number" ? (
              <p className="mt-3 text-[12px] text-[var(--color-text-tertiary,#8A97AD)]">
                {t("agents.skill.installCount", {
                  count: new Intl.NumberFormat().format(detail.installCount),
                })}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
