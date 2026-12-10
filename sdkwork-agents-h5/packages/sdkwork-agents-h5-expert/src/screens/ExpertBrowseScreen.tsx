import { useCallback, useEffect, useState } from "react";
import { Search, Sparkles, X } from "lucide-react";

import { MobileScreenHeader, MobileStateView, cn } from "@sdkwork/agents-h5-commons";

import {
  resolveAgentsExpertDescription,
  resolveAgentsExpertLabel,
  translateAgentsExpertText as t,
} from "../i18n";
import { ExpertService } from "../services/ExpertService";
import type { ExpertCard, ExpertDetail, ExpertDivision } from "../types";

type ViewStatus = "loading" | "ready" | "empty" | "error" | "unavailable";

const PAGE_SIZE = 24;

export interface ExpertBrowseScreenProps {
  onBack?: () => void;
  backLabel?: string;
  /** Starts a chat with the resolved expert agent; hidden when omitted. */
  onStartChat?: (agentId: string, expertName: string) => void;
  className?: string;
}

/**
 * Expert discovery surface (`app.agents.expert.browse`).
 *
 * Reads the Agents expert catalog (divisions and paged expert summaries) and
 * offers a direct hand-off into the existing conversation route by `agentId`.
 */
export function ExpertBrowseScreen({
  onBack,
  backLabel,
  onStartChat,
  className,
}: ExpertBrowseScreenProps) {
  const [status, setStatus] = useState<ViewStatus>("loading");
  const [divisions, setDivisions] = useState<readonly ExpertDivision[]>([]);
  const [activeDivision, setActiveDivision] = useState<string | null>(null);
  const [items, setItems] = useState<ExpertCard[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<ExpertCard | null>(null);
  const [detailRecord, setDetailRecord] = useState<ExpertDetail | null>(null);
  const [detailStatus, setDetailStatus] = useState<"idle" | "loading" | "error">("idle");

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
      setStatus("loading");
      try {
        const result = await ExpertService.list({
          ...(search.trim() ? { query: search.trim() } : {}),
          ...(divisionCode ? { divisionCode } : {}),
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
      void load(query, activeDivision);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [query, activeDivision, load]);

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

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-1 flex-col overflow-hidden",
        "bg-[var(--color-bg-color,#F4F7FC)]",
        className,
      )}
    >
      <MobileScreenHeader
        title={t("agents.expert.title")}
        {...(onBack ? { onBack } : {})}
        {...(backLabel ? { backLabel } : {})}
      />

      <div className="shrink-0 px-4 pb-2 pt-3">
        <label className="flex items-center gap-2 rounded-xl bg-[var(--color-surface-color,#FFFFFF)] px-3 py-2">
          <Search size={16} aria-hidden className="text-[var(--color-text-sub,#5B6B88)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("agents.expert.searchPlaceholder")}
            aria-label={t("agents.expert.searchLabel")}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-[var(--color-text-main,#0A1B3D)] outline-none placeholder:text-[var(--color-text-tertiary,#8A97AD)]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("agents.expert.detailClose")}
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
          onClick={() => setActiveDivision(null)}
          aria-pressed={activeDivision === null}
          className={cn(
            "shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors",
            activeDivision === null
              ? "bg-[var(--color-primary,#165DFF)] text-[var(--color-primary-on,#FFFFFF)]"
              : "bg-[var(--color-surface-color,#FFFFFF)] text-[var(--color-text-sub,#5B6B88)]",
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
              "shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors",
              activeDivision === division.code
                ? "bg-[var(--color-primary,#165DFF)] text-[var(--color-primary-on,#FFFFFF)]"
                : "bg-[var(--color-surface-color,#FFFFFF)] text-[var(--color-text-sub,#5B6B88)]",
            )}
          >
            {resolveAgentsExpertLabel(division)}
          </button>
        ))}
      </div>

      {status === "ready" ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <ul className="flex flex-col gap-2">
            {items.map((expert) => (
              <li key={expert.slug}>
                <button
                  type="button"
                  onClick={() => void openDetail(expert)}
                  aria-label={`${t("agents.expert.openHint")}: ${resolveAgentsExpertLabel(expert)}`}
                  className="flex w-full items-start gap-3 rounded-2xl bg-[var(--color-surface-color,#FFFFFF)] p-4 text-left"
                >
                  <span
                    aria-hidden
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-primary-subtle,#E8F0FF)] text-[20px]"
                  >
                    {expert.emoji || <Sparkles size={18} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[15px] font-semibold text-[var(--color-text-main,#0A1B3D)]">
                        {resolveAgentsExpertLabel(expert)}
                      </span>
                      <span className="shrink-0 rounded-full bg-[var(--color-surface-muted,#EAF1FB)] px-1.5 py-0.5 text-[10px] text-[var(--color-text-sub,#5B6B88)]">
                        {resolveAgentsExpertLabel(
                          divisions.find((entry) => entry.code === expert.divisionCode) ?? {
                            name: expert.divisionCode,
                            nameEn: expert.divisionCode,
                          },
                        )}
                      </span>
                    </span>
                    <span className="mt-1 line-clamp-2 block text-[12px] leading-5 text-[var(--color-text-sub,#5B6B88)]">
                      {resolveAgentsExpertDescription(expert)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {nextCursor ? (
            <button
              type="button"
              onClick={() => void load(query, activeDivision, nextCursor)}
              className="mt-3 w-full rounded-xl bg-[var(--color-surface-color,#FFFFFF)] py-2.5 text-[13px] font-medium text-[var(--color-primary,#165DFF)]"
            >
              {t("agents.expert.loadMore")}
            </button>
          ) : null}
        </div>
      ) : (
        <MobileStateView
          kind={status}
          message={t(
            status === "loading"
              ? "agents.expert.loading"
              : status === "empty"
                ? "agents.expert.empty"
                : status === "error"
                  ? "agents.expert.loadFailed"
                  : "agents.expert.unavailable",
          )}
          {...(status === "loading"
            ? {}
            : { retryLabel: t("agents.expert.retry"), onRetry: () => void load(query, activeDivision) })}
        />
      )}

      {detail ? (
        <div className="absolute inset-0 z-30 flex flex-col justify-end bg-[var(--color-scrim,rgba(10,27,61,0.45))]">
          <button
            type="button"
            aria-label={t("agents.expert.detailClose")}
            onClick={() => setDetail(null)}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <div className="relative max-h-[82%] overflow-y-auto rounded-t-3xl bg-[var(--color-surface-color,#FFFFFF)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-primary-subtle,#E8F0FF)] text-[24px]"
                >
                  {detail.emoji || <Sparkles size={20} />}
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-[17px] font-semibold text-[var(--color-text-main,#0A1B3D)]">
                    {resolveAgentsExpertLabel(detail)}
                  </h2>
                  <p className="truncate text-[12px] text-[var(--color-text-tertiary,#8A97AD)]">
                    {resolveAgentsExpertDescription(detail)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                aria-label={t("agents.expert.detailClose")}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted,#EAF1FB)]"
              >
                <X size={16} aria-hidden />
              </button>
            </div>

            <p className="mb-1 text-[11px] uppercase tracking-wide text-[var(--color-text-tertiary,#8A97AD)]">
              {t("agents.expert.persona")}
            </p>
            {detailStatus === "loading" ? (
              <p className="text-[13px] text-[var(--color-text-sub,#5B6B88)]">
                {t("agents.expert.personaLoading")}
              </p>
            ) : detailStatus === "error" ? (
              <p className="text-[13px] text-[var(--color-danger,#D24B4B)]">
                {t("agents.expert.loadFailed")}
              </p>
            ) : (
              <p className="max-h-[42vh] overflow-y-auto whitespace-pre-wrap text-[13px] leading-6 text-[var(--color-text-main,#0A1B3D)]">
                {detailRecord?.persona ?? ""}
              </p>
            )}

            {onStartChat && detailRecord ? (
              <button
                type="button"
                onClick={() => {
                  onStartChat(detailRecord.agentId, resolveAgentsExpertLabel(detailRecord));
                  setDetail(null);
                }}
                className="mt-4 w-full rounded-xl bg-[var(--color-primary,#165DFF)] py-2.5 text-[14px] font-medium text-[var(--color-primary-on,#FFFFFF)]"
              >
                {t("agents.expert.startChat")}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
