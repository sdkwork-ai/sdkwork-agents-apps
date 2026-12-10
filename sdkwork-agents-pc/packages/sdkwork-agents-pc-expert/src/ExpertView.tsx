import { useCallback, useEffect, useRef, useState } from "react";
import { Search, Sparkles, X } from "lucide-react";

import { cn } from "@sdkwork/agents-pc-commons";

import {
  resolveAgentsPcExpertDescription,
  resolveAgentsPcExpertLabel,
  translateAgentsPcExpertText as t,
} from "./i18n";
import { ExpertService } from "./services/ExpertService";
import type { ExpertCard, ExpertDetail, ExpertDivision } from "./types";

type ViewStatus = "loading" | "ready" | "empty" | "error" | "unavailable";
type DetailStatus = "idle" | "loading" | "error";

const PAGE_SIZE = 24;
const SEARCH_DEBOUNCE_MS = 300;

export interface ExpertViewProps {
  className?: string;
  /** Starts a chat with the resolved expert agent; hidden when omitted. */
  onStartChat?: (agentId: string, name: string) => void;
}

/**
 * Expert discovery view for the PC workbench (`app.agents.expert.browse`).
 *
 * Reads the Agents expert catalog through the injected port, filters by the
 * server-provided divisions, and loads the full persona for the detail dialog.
 * The conversation hand-off is opt-in through `onStartChat`.
 */
export function ExpertView({ className, onStartChat }: ExpertViewProps) {
  const [status, setStatus] = useState<ViewStatus>("loading");
  const [divisions, setDivisions] = useState<readonly ExpertDivision[]>([]);
  const [activeDivision, setActiveDivision] = useState<string | null>(null);
  const [items, setItems] = useState<ExpertCard[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [loadingMore, setLoadingMore] = useState(false);
  const [detail, setDetail] = useState<ExpertCard | null>(null);
  const [detailRecord, setDetailRecord] = useState<ExpertDetail | null>(null);
  const [detailStatus, setDetailStatus] = useState<DetailStatus>("idle");
  const requestSeq = useRef(0);

  useEffect(() => {
    let active = true;
    void ExpertService.listDivisions().then((records) => {
      if (active) {
        setDivisions(records);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(
    async (search: string, divisionCode: string | null, cursor?: string) => {
      const seq = requestSeq.current + 1;
      requestSeq.current = seq;
      if (cursor) {
        setLoadingMore(true);
      } else {
        setStatus("loading");
      }
      try {
        const result = await ExpertService.list({
          ...(search.trim() ? { query: search.trim() } : {}),
          ...(divisionCode ? { divisionCode } : {}),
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
    void load(debouncedQuery, activeDivision);
  }, [debouncedQuery, activeDivision, load]);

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

  const openDetail = useCallback(async (expert: ExpertCard) => {
    setDetail(expert);
    setDetailRecord(null);
    setDetailStatus("loading");
    try {
      const record = await ExpertService.retrieve(expert.slug);
      setDetailRecord(record);
      setDetailStatus("idle");
    } catch {
      setDetailStatus("error");
    }
  }, []);

  const divisionLabel = useCallback(
    (code: string): string =>
      resolveAgentsPcExpertLabel(
        divisions.find((entry) => entry.code === code) ?? { name: code, nameEn: code },
      ),
    [divisions],
  );

  const statusMessage =
    status === "loading"
      ? t("agents.expert.loading")
      : status === "empty"
        ? t("agents.expert.empty")
        : status === "error"
          ? t("agents.expert.loadFailed")
          : t("agents.expert.unavailable");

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
            {t("agents.expert.title")}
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
              placeholder={t("agents.expert.searchPlaceholder")}
              aria-label={t("agents.expert.searchLabel")}
              className="min-w-0 flex-1 bg-transparent text-[14px] text-[var(--ag-color-text-primary,#0A1B3D)] outline-none placeholder:text-[var(--ag-color-text-tertiary,#8A97AD)]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("agents.expert.detailClose")}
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
            onClick={() => setActiveDivision(null)}
            aria-pressed={activeDivision === null}
            className={cn(
              "h-8 rounded-full px-3.5 text-[12px] font-medium transition-colors",
              activeDivision === null
                ? "bg-[var(--ag-color-primary,#165DFF)] text-[var(--ag-color-primary-on,#FFFFFF)]"
                : "bg-[var(--ag-color-surface,#FFFFFF)] text-[var(--ag-color-text-secondary,#5B6B88)] hover:text-[var(--ag-color-primary,#165DFF)]",
            )}
          >
            {t("agents.expert.allDivisions")}
          </button>
          {divisions.map((division) => (
            <button
              key={division.code}
              type="button"
              onClick={() => setActiveDivision(division.code)}
              aria-pressed={activeDivision === division.code}
              title={t("agents.expert.expertCount", { count: division.expertCount })}
              className={cn(
                "h-8 rounded-full px-3.5 text-[12px] font-medium transition-colors",
                activeDivision === division.code
                  ? "bg-[var(--ag-color-primary,#165DFF)] text-[var(--ag-color-primary-on,#FFFFFF)]"
                  : "bg-[var(--ag-color-surface,#FFFFFF)] text-[var(--ag-color-text-secondary,#5B6B88)] hover:text-[var(--ag-color-primary,#165DFF)]",
              )}
            >
              {resolveAgentsPcExpertLabel(division)}
            </button>
          ))}
        </div>
      </header>

      {status === "ready" ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 md:px-8">
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((expert) => (
              <li key={expert.slug}>
                <button
                  type="button"
                  onClick={() => void openDetail(expert)}
                  aria-label={`${t("agents.expert.openHint")}: ${resolveAgentsPcExpertLabel(expert)}`}
                  className="flex h-full w-full flex-col items-start rounded-2xl bg-[var(--ag-color-surface,#FFFFFF)] p-5 text-left"
                >
                  <span className="flex w-full items-start gap-3">
                    <span
                      aria-hidden
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--ag-color-primary-subtle,#E8F0FF)] text-[22px]"
                    >
                      {expert.emoji || <Sparkles size={20} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">
                        {resolveAgentsPcExpertLabel(expert)}
                      </span>
                      <span className="mt-1 inline-block max-w-full truncate rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] px-2 py-0.5 text-[11px] text-[var(--ag-color-text-secondary,#5B6B88)]">
                        {divisionLabel(expert.divisionCode)}
                      </span>
                    </span>
                  </span>
                  <span className="mt-3 line-clamp-2 block text-[13px] leading-6 text-[var(--ag-color-text-secondary,#5B6B88)]">
                    {resolveAgentsPcExpertDescription(expert)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {nextCursor ? (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => void load(debouncedQuery, activeDivision, nextCursor)}
                disabled={loadingMore}
                className="h-9 rounded-full bg-[var(--ag-color-surface,#FFFFFF)] px-5 text-[13px] font-medium text-[var(--ag-color-primary,#165DFF)] disabled:opacity-60"
              >
                {loadingMore ? t("agents.expert.loading") : t("agents.expert.loadMore")}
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
              onClick={() => void load(debouncedQuery, activeDivision)}
              className="h-9 rounded-full bg-[var(--ag-color-primary,#165DFF)] px-5 text-[13px] font-medium text-[var(--ag-color-primary-on,#FFFFFF)] hover:bg-[var(--ag-color-primary-hover,#4080FF)]"
            >
              {t("agents.expert.retry")}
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
            aria-label={t("agents.expert.detailTitle")}
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-[620px] flex-col overflow-hidden rounded-2xl bg-[var(--ag-color-surface,#FFFFFF)]"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 px-6 pt-5">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--ag-color-primary-subtle,#E8F0FF)] text-[24px]"
                >
                  {detail.emoji || <Sparkles size={22} />}
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-[18px] font-semibold">
                    {resolveAgentsPcExpertLabel(detail)}
                  </h2>
                  <p className="mt-1 truncate text-[12px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                    {divisionLabel(detail.divisionCode)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                aria-label={t("agents.expert.detailClose")}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-text-secondary,#5B6B88)]"
              >
                <X size={16} aria-hidden />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
              <p className="whitespace-pre-wrap text-[14px] leading-7">
                {resolveAgentsPcExpertDescription(detail)}
              </p>

              {detail.tags.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {detail.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] px-2 py-0.5 text-[11px] text-[var(--ag-color-text-secondary,#5B6B88)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}

              <p className="mb-1.5 mt-5 text-[11px] uppercase tracking-wide text-[var(--ag-color-text-tertiary,#8A97AD)]">
                {t("agents.expert.persona")}
              </p>
              {detailStatus === "loading" ? (
                <p className="text-[13px] text-[var(--ag-color-text-secondary,#5B6B88)]">
                  {t("agents.expert.personaLoading")}
                </p>
              ) : detailStatus === "error" ? (
                <p className="text-[13px] text-[var(--ag-color-danger,#F53F3F)]">
                  {t("agents.expert.loadFailed")}
                </p>
              ) : (
                <p className="whitespace-pre-wrap text-[13px] leading-6">
                  {detailRecord?.persona ?? ""}
                </p>
              )}
            </div>

            {onStartChat && detailRecord ? (
              <div className="flex shrink-0 justify-end px-6 pb-5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onStartChat(detailRecord.agentId, resolveAgentsPcExpertLabel(detailRecord));
                    setDetail(null);
                  }}
                  className="h-9 rounded-full bg-[var(--ag-color-primary,#165DFF)] px-5 text-[13px] font-medium text-[var(--ag-color-primary-on,#FFFFFF)] hover:bg-[var(--ag-color-primary-hover,#4080FF)]"
                >
                  {t("agents.expert.startChat")}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
