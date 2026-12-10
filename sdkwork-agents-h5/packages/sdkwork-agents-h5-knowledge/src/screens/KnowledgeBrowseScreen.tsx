import { useCallback, useEffect, useState } from "react";
import { BookOpen, Search, X } from "lucide-react";

import { MobileScreenHeader, MobileStateView, cn } from "@sdkwork/agents-h5-commons";

import { translateAgentsKnowledgeText as t } from "../i18n";
import { KnowledgeService } from "../services/KnowledgeService";
import type { KnowledgeCatalogItem } from "../types";

type ViewStatus = "loading" | "ready" | "empty" | "error" | "unavailable";

const PAGE_SIZE = 24;

function formatCount(value: number | undefined): string | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  return new Intl.NumberFormat().format(value);
}

export interface KnowledgeBrowseScreenProps {
  onBack?: () => void;
  backLabel?: string;
  className?: string;
}

/**
 * Knowledge discovery surface (`app.agents.knowledge.browse`).
 *
 * Renders only data returned by the injected knowledgebase transport. The
 * discovery hub links here; the screen itself owns search, subscription state,
 * detail presentation and the four honest states.
 */
export function KnowledgeBrowseScreen({
  onBack,
  backLabel,
  className,
}: KnowledgeBrowseScreenProps) {
  const [status, setStatus] = useState<ViewStatus>("loading");
  const [items, setItems] = useState<KnowledgeCatalogItem[]>([]);
  const [query, setQuery] = useState("");
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [detail, setDetail] = useState<KnowledgeCatalogItem | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async (search: string, cursor?: string) => {
    setStatus("loading");
    setActionError(null);
    try {
      const result = await KnowledgeService.list({
        ...(search.trim() ? { query: search.trim() } : {}),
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
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void load(query);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [query, load]);

  const retry = useCallback(() => {
    void load(query);
  }, [load, query]);

  const toggleSubscription = useCallback(
    async (item: KnowledgeCatalogItem) => {
      if (pendingId) {
        return;
      }
      setPendingId(item.id);
      setActionError(null);
      try {
        const subscribed = !item.subscribed;
        await KnowledgeService.setSubscribed(item.id, subscribed);
        const apply = (entry: KnowledgeCatalogItem): KnowledgeCatalogItem => ({
          ...entry,
          subscribed,
          ...(typeof entry.subscriberCount === "number"
            ? {
                subscriberCount: Math.max(
                  0,
                  entry.subscriberCount + (subscribed ? 1 : -1),
                ),
              }
            : {}),
        });
        setItems((previous) => previous.map((entry) => (entry.id === item.id ? apply(entry) : entry)));
        setDetail((previous) => (previous && previous.id === item.id ? apply(previous) : previous));
      } catch {
        setActionError(t("agents.knowledge.subscribeFailed"));
      } finally {
        setPendingId(null);
      }
    },
    [pendingId],
  );

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-1 flex-col overflow-hidden",
        "bg-[var(--color-bg-color,#F4F7FC)]",
        className,
      )}
    >
      <MobileScreenHeader
        title={t("agents.knowledge.title")}
        {...(onBack ? { onBack } : {})}
        {...(backLabel ? { backLabel } : {})}
      />

      <div className="shrink-0 px-4 pb-3 pt-3">
        <label className="flex items-center gap-2 rounded-xl bg-[var(--color-surface-color,#FFFFFF)] px-3 py-2">
          <Search size={16} aria-hidden className="text-[var(--color-text-sub,#5B6B88)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("agents.knowledge.searchPlaceholder")}
            aria-label={t("agents.knowledge.searchLabel")}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-[var(--color-text-main,#0A1B3D)] outline-none placeholder:text-[var(--color-text-tertiary,#8A97AD)]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("agents.knowledge.detailClose")}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-surface-muted,#EAF1FB)]"
            >
              <X size={13} aria-hidden />
            </button>
          ) : null}
        </label>
      </div>

      {actionError ? (
        <p className="mx-4 mb-2 rounded-lg bg-[var(--color-surface-muted,#EAF1FB)] px-3 py-2 text-[12px] text-[var(--color-danger,#D24B4B)]" role="alert">
          {actionError}
        </p>
      ) : null}

      {status === "ready" ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl bg-[var(--color-surface-color,#FFFFFF)] p-4"
              >
                <button
                  type="button"
                  onClick={() => setDetail(item)}
                  aria-label={`${t("agents.knowledge.openHint")}: ${item.title}`}
                  className="flex w-full items-start gap-3 text-left"
                >
                  <span
                    aria-hidden
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-subtle,#E8F0FF)] text-[var(--color-primary,#165DFF)]"
                  >
                    <BookOpen size={19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-[var(--color-text-main,#0A1B3D)]">
                      {item.title}
                    </span>
                    {item.author ? (
                      <span className="mt-0.5 block truncate text-[11px] text-[var(--color-text-tertiary,#8A97AD)]">
                        {t("agents.knowledge.author", { author: item.author })}
                      </span>
                    ) : null}
                    <span className="mt-1 line-clamp-2 block text-[12px] leading-5 text-[var(--color-text-sub,#5B6B88)]">
                      {item.description}
                    </span>
                  </span>
                </button>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-[11px] text-[var(--color-text-tertiary,#8A97AD)]">
                    {formatCount(item.subscriberCount) ? (
                      <span className="truncate">
                        {t("agents.knowledge.subscribers", { count: formatCount(item.subscriberCount) ?? 0 })}
                      </span>
                    ) : null}
                    {formatCount(item.documentCount) ? (
                      <span className="truncate">
                        {t("agents.knowledge.documents", { count: formatCount(item.documentCount) ?? 0 })}
                      </span>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    onClick={() => void toggleSubscription(item)}
                    disabled={pendingId === item.id}
                    aria-pressed={item.subscribed}
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1 text-[12px] font-medium transition-colors",
                      item.subscribed
                        ? "bg-[var(--color-surface-muted,#EAF1FB)] text-[var(--color-text-sub,#5B6B88)]"
                        : "bg-[var(--color-primary,#165DFF)] text-[var(--color-primary-on,#FFFFFF)]",
                    )}
                  >
                    {item.subscribed
                      ? t("agents.knowledge.subscribed")
                      : t("agents.knowledge.subscribe")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {nextCursor ? (
            <button
              type="button"
              onClick={() => void load(query, nextCursor)}
              className="mt-3 w-full rounded-xl bg-[var(--color-surface-color,#FFFFFF)] py-2.5 text-[13px] font-medium text-[var(--color-primary,#165DFF)]"
            >
              {t("agents.knowledge.loadMore")}
            </button>
          ) : null}
        </div>
      ) : (
        <MobileStateView
          kind={status}
          message={t(
            status === "loading"
              ? "agents.knowledge.loading"
              : status === "empty"
                ? "agents.knowledge.empty"
                : status === "error"
                  ? "agents.knowledge.loadFailed"
                  : "agents.knowledge.unavailable",
          )}
          {...(status === "loading"
            ? {}
            : {
                retryLabel: t("agents.knowledge.retry"),
                onRetry: retry,
              })}
        />
      )}

      {detail ? (
        <div className="absolute inset-0 z-30 flex flex-col justify-end bg-[var(--color-scrim,rgba(10,27,61,0.45))]">
          <button
            type="button"
            aria-label={t("agents.knowledge.detailClose")}
            onClick={() => setDetail(null)}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <div className="relative max-h-[80%] overflow-y-auto rounded-t-3xl bg-[var(--color-surface-color,#FFFFFF)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-[17px] font-semibold text-[var(--color-text-main,#0A1B3D)]">
                  {detail.title}
                </h2>
                {detail.author ? (
                  <p className="mt-0.5 text-[12px] text-[var(--color-text-tertiary,#8A97AD)]">
                    {t("agents.knowledge.author", { author: detail.author })}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                aria-label={t("agents.knowledge.detailClose")}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted,#EAF1FB)]"
              >
                <X size={16} aria-hidden />
              </button>
            </div>
            <p className="whitespace-pre-wrap text-[13px] leading-6 text-[var(--color-text-main,#0A1B3D)]">
              {detail.description}
            </p>
            {detail.tags.length > 0 ? (
              <div className="mt-3">
                <p className="mb-1 text-[11px] uppercase tracking-wide text-[var(--color-text-tertiary,#8A97AD)]">
                  {t("agents.knowledge.tagsLabel")}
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
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-[12px] text-[var(--color-text-tertiary,#8A97AD)]">
                {formatCount(detail.subscriberCount)
                  ? t("agents.knowledge.subscribers", { count: formatCount(detail.subscriberCount) ?? 0 })
                  : ""}
              </span>
              <button
                type="button"
                onClick={() => void toggleSubscription(detail)}
                disabled={pendingId === detail.id}
                aria-pressed={detail.subscribed}
                className={cn(
                  "rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors",
                  detail.subscribed
                    ? "bg-[var(--color-surface-muted,#EAF1FB)] text-[var(--color-text-sub,#5B6B88)]"
                    : "bg-[var(--color-primary,#165DFF)] text-[var(--color-primary-on,#FFFFFF)]",
                )}
              >
                {detail.subscribed
                  ? t("agents.knowledge.subscribed")
                  : t("agents.knowledge.subscribe")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
