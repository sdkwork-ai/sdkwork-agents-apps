import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Search, X } from "lucide-react";

import { cn } from "@sdkwork/agents-pc-commons";

import { translateAgentsPcKnowledgeText as t } from "./i18n";
import { KnowledgeService } from "./services/KnowledgeService";
import type { KnowledgeCatalogItem } from "./types";

type ViewStatus = "loading" | "ready" | "empty" | "error" | "unavailable";

const PAGE_SIZE = 24;
const SEARCH_DEBOUNCE_MS = 300;

function formatCount(value: number | undefined): string | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  return new Intl.NumberFormat().format(value);
}

export interface KnowledgeViewProps {
  className?: string;
}

/**
 * Knowledge discovery view for the PC workbench (`app.agents.knowledge.browse`).
 *
 * Renders only data returned by the injected knowledgebase transport. The view
 * owns search, subscription state, the detail dialog and the four honest states;
 * the application root owns transport composition.
 */
export function KnowledgeView({ className }: KnowledgeViewProps) {
  const [status, setStatus] = useState<ViewStatus>("loading");
  const [items, setItems] = useState<KnowledgeCatalogItem[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [loadingMore, setLoadingMore] = useState(false);
  const [detail, setDetail] = useState<KnowledgeCatalogItem | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const requestSeq = useRef(0);

  const load = useCallback(async (search: string, cursor?: string) => {
    const seq = requestSeq.current + 1;
    requestSeq.current = seq;
    setActionError(null);
    if (cursor) {
      setLoadingMore(true);
    } else {
      setStatus("loading");
    }
    try {
      const result = await KnowledgeService.list({
        ...(search.trim() ? { query: search.trim() } : {}),
        ...(cursor ? { cursor } : {}),
        pageSize: PAGE_SIZE,
      });
      if (seq !== requestSeq.current) {
        return;
      }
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
      if (seq !== requestSeq.current) {
        return;
      }
      if (cursor) {
        setActionError(t("agents.knowledge.loadFailed"));
      } else {
        setItems([]);
        setNextCursor(undefined);
        setStatus("error");
      }
    } finally {
      if (seq === requestSeq.current) {
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setDebouncedQuery(query),
      SEARCH_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    void load(debouncedQuery);
  }, [debouncedQuery, load]);

  useEffect(() => {
    if (!detail) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDetail(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detail]);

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
        setItems((previous) =>
          previous.map((entry) => (entry.id === item.id ? apply(entry) : entry)),
        );
        setDetail((previous) =>
          previous && previous.id === item.id ? apply(previous) : previous,
        );
      } catch {
        setActionError(t("agents.knowledge.subscribeFailed"));
      } finally {
        setPendingId(null);
      }
    },
    [pendingId],
  );

  const statusMessage =
    status === "loading"
      ? t("agents.knowledge.loading")
      : status === "empty"
        ? t("agents.knowledge.empty")
        : status === "error"
          ? t("agents.knowledge.loadFailed")
          : t("agents.knowledge.unavailable");

  return (
    <div
      className={cn(
        "flex min-h-0 w-full flex-1 flex-col overflow-hidden",
        "bg-[var(--ag-color-background,#F4F7FC)]",
        "text-[var(--ag-color-text-primary,#0A1B3D)]",
        className,
      )}
    >
      <header className="shrink-0 px-6 pb-4 pt-6 md:px-8">
        <div className="flex items-baseline gap-2">
          <h1 className="text-[22px] font-semibold tracking-tight">
            {t("agents.knowledge.title")}
          </h1>
          {status === "ready" ? (
            <span
              aria-hidden
              className="text-[13px] tabular-nums text-[var(--ag-color-text-tertiary,#8A97AD)]"
            >
              {items.length}
            </span>
          ) : null}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <label className="flex h-10 w-full max-w-[420px] items-center gap-2 rounded-full bg-[var(--ag-color-surface,#FFFFFF)] px-4">
            <Search
              size={16}
              aria-hidden
              className="shrink-0 text-[var(--ag-color-text-secondary,#5B6B88)]"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("agents.knowledge.searchPlaceholder")}
              aria-label={t("agents.knowledge.searchLabel")}
              className="min-w-0 flex-1 bg-transparent text-[14px] text-[var(--ag-color-text-primary,#0A1B3D)] outline-none placeholder:text-[var(--ag-color-text-tertiary,#8A97AD)]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("agents.knowledge.detailClose")}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-text-secondary,#5B6B88)]"
              >
                <X size={13} aria-hidden />
              </button>
            ) : null}
          </label>
        </div>

        {actionError && !detail ? (
          <p
            role="alert"
            className="mt-3 inline-flex rounded-full bg-[var(--ag-color-surface,#FFFFFF)] px-3 py-1.5 text-[12px] text-[var(--ag-color-danger,#F53F3F)]"
          >
            {actionError}
          </p>
        ) : null}
      </header>

      {status === "ready" ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 md:px-8">
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col rounded-2xl bg-[var(--ag-color-surface,#FFFFFF)] p-5"
              >
                <button
                  type="button"
                  onClick={() => setDetail(item)}
                  aria-label={`${t("agents.knowledge.openHint")}: ${item.title}`}
                  className="flex flex-1 flex-col items-start text-left"
                >
                  <span className="flex w-full items-center gap-2.5">
                    <span
                      aria-hidden
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ag-color-primary-subtle,#E8F0FF)] text-[var(--ag-color-primary,#165DFF)]"
                    >
                      <BookOpen size={18} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-semibold">
                        {item.title}
                      </span>
                      {item.author ? (
                        <span className="mt-0.5 block truncate text-[11px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                          {t("agents.knowledge.author", { author: item.author })}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className="mt-3 line-clamp-2 block text-[13px] leading-6 text-[var(--ag-color-text-secondary,#5B6B88)]">
                    {item.description}
                  </span>
                  {item.tags.length > 0 ? (
                    <span className="mt-3 flex flex-wrap gap-1.5">
                      {item.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] px-2 py-0.5 text-[11px] text-[var(--ag-color-text-secondary,#5B6B88)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </button>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                    {formatCount(item.subscriberCount) ? (
                      <span>
                        {t("agents.knowledge.subscribers", {
                          count: formatCount(item.subscriberCount) ?? 0,
                        })}
                      </span>
                    ) : null}
                    {formatCount(item.documentCount) ? (
                      <span>
                        {t("agents.knowledge.documents", {
                          count: formatCount(item.documentCount) ?? 0,
                        })}
                      </span>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    onClick={() => void toggleSubscription(item)}
                    disabled={pendingId === item.id}
                    aria-pressed={item.subscribed}
                    className={cn(
                      "h-8 shrink-0 rounded-full px-3.5 text-[12px] font-medium transition-colors disabled:opacity-60",
                      item.subscribed
                        ? "bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-text-secondary,#5B6B88)]"
                        : "bg-[var(--ag-color-primary,#165DFF)] text-[var(--ag-color-primary-on,#FFFFFF)] hover:bg-[var(--ag-color-primary-hover,#4080FF)]",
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
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => void load(debouncedQuery, nextCursor)}
                disabled={loadingMore}
                className="h-9 rounded-full bg-[var(--ag-color-surface,#FFFFFF)] px-5 text-[13px] font-medium text-[var(--ag-color-primary,#165DFF)] disabled:opacity-60"
              >
                {loadingMore
                  ? t("agents.knowledge.loading")
                  : t("agents.knowledge.loadMore")}
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <div
          aria-live="polite"
          className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 pb-16 text-center"
        >
          <p className="max-w-[420px] text-[14px] leading-6 text-[var(--ag-color-text-secondary,#5B6B88)]">
            {statusMessage}
          </p>
          {status === "error" || status === "unavailable" ? (
            <button
              type="button"
              onClick={() => void load(debouncedQuery)}
              className="h-9 rounded-full bg-[var(--ag-color-primary,#165DFF)] px-5 text-[13px] font-medium text-[var(--ag-color-primary-on,#FFFFFF)] hover:bg-[var(--ag-color-primary-hover,#4080FF)]"
            >
              {t("agents.knowledge.retry")}
            </button>
          ) : null}
        </div>
      )}

      {detail ? (
        <div
          role="presentation"
          onClick={() => setDetail(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ag-color-scrim,rgba(10,27,61,0.45))] p-6"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("agents.knowledge.detailTitle")}
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-[600px] flex-col overflow-hidden rounded-2xl bg-[var(--ag-color-surface,#FFFFFF)]"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 px-6 pt-5">
              <div className="min-w-0">
                <h2 className="truncate text-[18px] font-semibold">{detail.title}</h2>
                {detail.author ? (
                  <p className="mt-1 text-[12px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                    {t("agents.knowledge.author", { author: detail.author })}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                aria-label={t("agents.knowledge.detailClose")}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-text-secondary,#5B6B88)]"
              >
                <X size={16} aria-hidden />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
              <p className="whitespace-pre-wrap text-[14px] leading-7">
                {detail.description}
              </p>
              {detail.tags.length > 0 ? (
                <div className="mt-4">
                  <p className="mb-1.5 text-[11px] uppercase tracking-wide text-[var(--ag-color-text-tertiary,#8A97AD)]">
                    {t("agents.knowledge.tagsLabel")}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {detail.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] px-2 py-0.5 text-[11px] text-[var(--ag-color-text-secondary,#5B6B88)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {actionError ? (
              <p
                role="alert"
                className="shrink-0 px-6 pb-1 pt-2 text-[12px] text-[var(--ag-color-danger,#F53F3F)]"
              >
                {actionError}
              </p>
            ) : null}

            <div className="flex shrink-0 items-center justify-between gap-3 px-6 pb-5 pt-2">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                {formatCount(detail.subscriberCount) ? (
                  <span>
                    {t("agents.knowledge.subscribers", {
                      count: formatCount(detail.subscriberCount) ?? 0,
                    })}
                  </span>
                ) : null}
                {formatCount(detail.documentCount) ? (
                  <span>
                    {t("agents.knowledge.documents", {
                      count: formatCount(detail.documentCount) ?? 0,
                    })}
                  </span>
                ) : null}
              </span>
              <button
                type="button"
                onClick={() => void toggleSubscription(detail)}
                disabled={pendingId === detail.id}
                aria-pressed={detail.subscribed}
                className={cn(
                  "h-9 shrink-0 rounded-full px-4 text-[13px] font-medium transition-colors disabled:opacity-60",
                  detail.subscribed
                    ? "bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-text-secondary,#5B6B88)]"
                    : "bg-[var(--ag-color-primary,#165DFF)] text-[var(--ag-color-primary-on,#FFFFFF)] hover:bg-[var(--ag-color-primary-hover,#4080FF)]",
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
