import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Plug, Search, X } from "lucide-react";

import { cn } from "@sdkwork/agents-pc-commons";

import { translateAgentsPcConnectorText as t } from "./i18n";
import { ConnectorService } from "./services/ConnectorService";
import type { ConnectorCard, ConnectorCategory, ConnectorDetail } from "./types";

type ViewStatus = "loading" | "ready" | "empty" | "error" | "unavailable";
type DetailStatus = "idle" | "loading" | "error";

const PAGE_SIZE = 24;
const SEARCH_DEBOUNCE_MS = 300;

export interface ConnectorViewProps {
  className?: string;
}

/**
 * Connector discovery view for the PC workbench (`app.agents.connector.browse`).
 *
 * Reads the MCP connector catalog through the injected port. The surface is
 * read-only: cards present catalog data and the dialog loads the catalog entry
 * detail (description, server mounts, guided prompt count, homepage).
 */
export function ConnectorView({ className }: ConnectorViewProps) {
  const [status, setStatus] = useState<ViewStatus>("loading");
  const [categories, setCategories] = useState<readonly ConnectorCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [items, setItems] = useState<ConnectorCard[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [loadingMore, setLoadingMore] = useState(false);
  const [detail, setDetail] = useState<ConnectorCard | null>(null);
  const [detailRecord, setDetailRecord] = useState<ConnectorDetail | null>(null);
  const [detailStatus, setDetailStatus] = useState<DetailStatus>("idle");
  const requestSeq = useRef(0);

  useEffect(() => {
    let active = true;
    void ConnectorService.listCategories().then((records) => {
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
      const seq = requestSeq.current + 1;
      requestSeq.current = seq;
      if (cursor) {
        setLoadingMore(true);
      } else {
        setStatus("loading");
      }
      try {
        const result = await ConnectorService.list({
          ...(search.trim() ? { query: search.trim() } : {}),
          ...(categoryCode ? { categoryCode } : {}),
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
        setItems([]);
        setNextCursor(undefined);
        setStatus("error");
      } finally {
        if (seq === requestSeq.current) {
          setLoadingMore(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setDebouncedQuery(query),
      SEARCH_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    void load(debouncedQuery, activeCategory);
  }, [debouncedQuery, activeCategory, load]);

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

  const openDetail = useCallback(async (entry: ConnectorCard) => {
    setDetail(entry);
    setDetailRecord(null);
    setDetailStatus("loading");
    try {
      const record = await ConnectorService.retrieve(entry.entryKey);
      setDetailRecord(record);
      setDetailStatus("idle");
    } catch {
      setDetailStatus("error");
    }
  }, []);

  const statusMessage =
    status === "loading"
      ? t("agents.connector.loading")
      : status === "empty"
        ? t("agents.connector.empty")
        : status === "error"
          ? t("agents.connector.loadFailed")
          : t("agents.connector.unavailable");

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
            {t("agents.connector.title")}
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
              placeholder={t("agents.connector.searchPlaceholder")}
              aria-label={t("agents.connector.searchLabel")}
              className="min-w-0 flex-1 bg-transparent text-[14px] text-[var(--ag-color-text-primary,#0A1B3D)] outline-none placeholder:text-[var(--ag-color-text-tertiary,#8A97AD)]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("agents.connector.detailClose")}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-text-secondary,#5B6B88)]"
              >
                <X size={13} aria-hidden />
              </button>
            ) : null}
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory(null)}
            aria-pressed={activeCategory === null}
            className={cn(
              "h-8 rounded-full px-3.5 text-[12px] font-medium transition-colors",
              activeCategory === null
                ? "bg-[var(--ag-color-primary,#165DFF)] text-[var(--ag-color-primary-on,#FFFFFF)]"
                : "bg-[var(--ag-color-surface,#FFFFFF)] text-[var(--ag-color-text-secondary,#5B6B88)] hover:text-[var(--ag-color-primary,#165DFF)]",
            )}
          >
            {t("agents.connector.allCategories")}
          </button>
          {categories.map((category) => (
            <button
              key={category.code}
              type="button"
              onClick={() => setActiveCategory(category.code)}
              aria-pressed={activeCategory === category.code}
              className={cn(
                "h-8 rounded-full px-3.5 text-[12px] font-medium transition-colors",
                activeCategory === category.code
                  ? "bg-[var(--ag-color-primary,#165DFF)] text-[var(--ag-color-primary-on,#FFFFFF)]"
                  : "bg-[var(--ag-color-surface,#FFFFFF)] text-[var(--ag-color-text-secondary,#5B6B88)] hover:text-[var(--ag-color-primary,#165DFF)]",
              )}
            >
              {category.name}
            </button>
          ))}
        </div>
      </header>

      {status === "ready" ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 md:px-8">
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => void openDetail(entry)}
                  aria-label={`${t("agents.connector.openHint")}: ${entry.name}`}
                  className="flex h-full w-full flex-col items-start rounded-2xl bg-[var(--ag-color-surface,#FFFFFF)] p-5 text-left"
                >
                  <span className="flex w-full items-start gap-3">
                    <span
                      aria-hidden
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ag-color-primary-subtle,#E8F0FF)] text-[var(--ag-color-primary,#165DFF)]"
                    >
                      <Plug size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-semibold">
                          {entry.name}
                        </span>
                        {entry.featured ? (
                          <span className="shrink-0 rounded-full bg-[var(--ag-color-primary-subtle,#E8F0FF)] px-2 py-0.5 text-[10px] font-medium text-[var(--ag-color-primary,#165DFF)]">
                            {t("agents.connector.featured")}
                          </span>
                        ) : null}
                      </span>
                      {entry.vendor ? (
                        <span className="mt-0.5 block truncate text-[11px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                          {t("agents.connector.vendor", { vendor: entry.vendor })}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className="mt-3 line-clamp-2 block text-[13px] leading-6 text-[var(--ag-color-text-secondary,#5B6B88)]">
                    {entry.summary}
                  </span>
                  {entry.transport ? (
                    <span className="mt-3 inline-block rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] px-2 py-0.5 text-[11px] text-[var(--ag-color-text-secondary,#5B6B88)]">
                      {t("agents.connector.transport", { transport: entry.transport })}
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
          {nextCursor ? (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => void load(debouncedQuery, activeCategory, nextCursor)}
                disabled={loadingMore}
                className="h-9 rounded-full bg-[var(--ag-color-surface,#FFFFFF)] px-5 text-[13px] font-medium text-[var(--ag-color-primary,#165DFF)] disabled:opacity-60"
              >
                {loadingMore
                  ? t("agents.connector.loading")
                  : t("agents.connector.loadMore")}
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
              onClick={() => void load(debouncedQuery, activeCategory)}
              className="h-9 rounded-full bg-[var(--ag-color-primary,#165DFF)] px-5 text-[13px] font-medium text-[var(--ag-color-primary-on,#FFFFFF)] hover:bg-[var(--ag-color-primary-hover,#4080FF)]"
            >
              {t("agents.connector.retry")}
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
            aria-label={t("agents.connector.detailTitle")}
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-[620px] flex-col overflow-hidden rounded-2xl bg-[var(--ag-color-surface,#FFFFFF)]"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 px-6 pt-5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-[18px] font-semibold">{detail.name}</h2>
                  {detail.featured ? (
                    <span className="shrink-0 rounded-full bg-[var(--ag-color-primary-subtle,#E8F0FF)] px-2 py-0.5 text-[10px] font-medium text-[var(--ag-color-primary,#165DFF)]">
                      {t("agents.connector.featured")}
                    </span>
                  ) : null}
                </div>
                {detail.vendor ? (
                  <p className="mt-1 text-[12px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                    {t("agents.connector.vendor", { vendor: detail.vendor })}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                aria-label={t("agents.connector.detailClose")}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-text-secondary,#5B6B88)]"
              >
                <X size={16} aria-hidden />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
              {detailStatus === "loading" ? (
                <p className="text-[14px] text-[var(--ag-color-text-secondary,#5B6B88)]">
                  {t("agents.connector.loading")}
                </p>
              ) : detailStatus === "error" ? (
                <p className="text-[14px] text-[var(--ag-color-danger,#F53F3F)]">
                  {t("agents.connector.loadFailed")}
                </p>
              ) : (
                <>
                  <p className="whitespace-pre-wrap text-[14px] leading-7">
                    {detailRecord?.description || detail.summary}
                  </p>

                  {detail.tags.length > 0 ? (
                    <div className="mt-4">
                      <p className="mb-1.5 text-[11px] uppercase tracking-wide text-[var(--ag-color-text-tertiary,#8A97AD)]">
                        {t("agents.connector.tagsLabel")}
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

                  {detailRecord && detailRecord.servers.length > 0 ? (
                    <div className="mt-4">
                      <p className="mb-1.5 text-[11px] uppercase tracking-wide text-[var(--ag-color-text-tertiary,#8A97AD)]">
                        {t("agents.connector.servers")}
                      </p>
                      <ul className="flex flex-col gap-2">
                        {detailRecord.servers.map((server) => (
                          <li
                            key={server.serverKey}
                            className="rounded-xl bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-[12px] text-[var(--ag-color-text-secondary,#5B6B88)]"
                          >
                            <span className="font-medium text-[var(--ag-color-text-primary,#0A1B3D)]">
                              {server.serverName}
                            </span>
                            <span className="ml-2">{server.transport}</span>
                            {server.url ? (
                              <span className="ml-2 break-all">{server.url}</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {detailRecord && detailRecord.promptCount > 0 ? (
                    <p className="mt-4 text-[12px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                      {t("agents.connector.prompts", { count: detailRecord.promptCount })}
                    </p>
                  ) : null}
                </>
              )}
            </div>

            {detailStatus === "idle" && detailRecord?.homepage ? (
              <div className="shrink-0 px-6 pb-5 pt-2">
                <a
                  href={detailRecord.homepage}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ag-color-primary,#165DFF)] hover:text-[var(--ag-color-primary-hover,#4080FF)]"
                >
                  <ExternalLink size={14} aria-hidden />
                  {t("agents.connector.homepage")}
                </a>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
