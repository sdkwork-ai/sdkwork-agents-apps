import { useCallback, useEffect, useId, useState } from "react";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";

import type {
  AgentSelectorAgent,
  AgentSelectorDirectory,
  AgentSelectorLabels,
} from "./types";
import { useAgentSelector } from "./useAgentSelector";

/** Props of {@link AgentSelector}. */
export interface AgentSelectorProps {
  /** Injected directory; pass a stable (memoized) reference. */
  directory: AgentSelectorDirectory;
  /** Controlled selection. Omit for an uncontrolled component. */
  value?: AgentSelectorAgent | null;
  /** Selection change callback; receives `null` when the selection is cleared. */
  onChange: (agent: AgentSelectorAgent | null) => void;
  /** Required UI copy, including the listbox accessible name. */
  labels: AgentSelectorLabels;
  /** Requested page size; defaults to 20. */
  pageSize?: number;
  /** Disables search, selection and paging. */
  disabled?: boolean;
  /** Load the first page on mount; defaults to `true`. */
  autoLoad?: boolean;
  /** Extra classes appended to the root element. */
  className?: string;
  /** Optional per-agent slot rendered below the built-in meta chips. */
  renderMeta?: (agent: AgentSelectorAgent) => ReactNode;
  /**
   * Debounce in milliseconds for typing-driven search. `0` (default) keeps
   * the control explicit: Enter or the search button runs the query.
   */
  searchDebounceMs?: number;
}

function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

function formatCount(template: string, count: number): string {
  return template.includes("{count}")
    ? template.replaceAll("{count}", String(count))
    : template;
}

function initialOf(agent: AgentSelectorAgent): string {
  return agent.displayName.trim().charAt(0).toUpperCase() || "?";
}

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      className="h-4 w-4"
    >
      <circle cx="7" cy="7" r="4.25" />
      <path d="m10.5 10.5 3 3" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
    >
      <path d="m3 8.5 3 3 7-7" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      className="h-3.5 w-3.5"
    >
      <path d="m4 4 8 8M12 4l-8 8" />
    </svg>
  );
}

function AgentAvatar({ agent }: { agent: AgentSelectorAgent }) {
  if (agent.avatarUrl) {
    return (
      <img
        src={agent.avatarUrl}
        alt=""
        loading="lazy"
        className="mt-0.5 h-8 w-8 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-300"
    >
      {initialOf(agent)}
    </span>
  );
}

function MetaChip({
  children,
  variant = "tag",
}: {
  children: ReactNode;
  variant?: "status" | "visibility" | "tag";
}) {
  const tone =
    variant === "status"
      ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
      : variant === "visibility"
        ? "border border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400"
        : "bg-slate-50 text-slate-500 dark:bg-slate-900 dark:text-slate-400";
  return (
    <span
      className={cx(
        "inline-flex max-w-[10rem] items-center truncate rounded-full px-2 py-0.5 text-[11px] font-medium",
        tone,
      )}
    >
      {children}
    </span>
  );
}

function LoadingRow({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 px-3 py-8 text-xs text-slate-500 dark:text-slate-400"
    >
      <span
        aria-hidden="true"
        className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-transparent dark:border-slate-600 dark:border-t-transparent"
      />
      <span>{label}</span>
    </div>
  );
}

function ErrorPanel({
  message,
  retryLabel,
  onRetry,
  disabled,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
  disabled: boolean;
}) {
  return (
    <div
      role="alert"
      className="m-1 flex flex-col items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-4 text-center text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
    >
      <p className="leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        disabled={disabled}
        className="rounded-md border border-rose-300 px-2 py-1 font-medium transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-800 dark:hover:bg-rose-900/40"
      >
        {retryLabel}
      </button>
    </div>
  );
}

/**
 * Accessible, Tailwind-styled agent picker.
 *
 * Controlled or semi-controlled through `value` / `onChange`. Search runs on
 * Enter or the search button (optionally debounced), the result list is a
 * `listbox` of `option`s with roving Arrow/Home/End focus, and Escape clears
 * the filter while the input has text and the selection otherwise.
 */
export function AgentSelector(props: AgentSelectorProps) {
  const {
    directory,
    value,
    onChange,
    labels,
    pageSize,
    disabled = false,
    autoLoad = true,
    className,
    renderMeta,
    searchDebounceMs = 0,
  } = props;

  const {
    items,
    totalItems,
    hasMore,
    query,
    isLoading,
    isLoadingMore,
    error,
    selectedAgent,
    search,
    reload,
    loadMore,
    select,
  } = useAgentSelector({ directory, pageSize, autoLoad, value, onChange });

  const [draft, setDraft] = useState(query);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const hintId = `${baseId}-hint`;
  const inputId = `${baseId}-search`;
  const listId = `${baseId}-listbox`;

  useEffect(() => {
    setDraft(query);
  }, [query]);

  useEffect(() => {
    if (searchDebounceMs <= 0) {
      return;
    }
    const next = draft.trim();
    if (next === query) {
      return;
    }
    const timer = window.setTimeout(() => {
      search(next);
    }, searchDebounceMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [draft, query, search, searchDebounceMs]);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (disabled) {
        return;
      }
      search(draft);
    },
    [disabled, draft, search],
  );

  const handleSearchKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== "Escape") {
        return;
      }
      if (draft.length === 0 && query.length === 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setDraft("");
      if (query.length > 0) {
        search("");
      }
    },
    [draft, query, search],
  );

  const handleRootKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.key !== "Escape" || selectedAgent === null || disabled) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      select(null);
    },
    [disabled, select, selectedAgent],
  );

  const handleListKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    const navigationKeys = ["ArrowDown", "ArrowUp", "Home", "End"];
    if (!navigationKeys.includes(event.key)) {
      return;
    }
    const options = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[role="option"]'),
    );
    if (options.length === 0) {
      return;
    }
    const activeIndex = options.findIndex(
      (option) => option === document.activeElement,
    );
    let nextIndex = 0;
    if (event.key === "End") {
      nextIndex = options.length - 1;
    } else if (event.key === "ArrowDown") {
      nextIndex = activeIndex < 0 ? 0 : Math.min(activeIndex + 1, options.length - 1);
    } else if (event.key === "ArrowUp") {
      nextIndex =
        activeIndex < 0 ? options.length - 1 : Math.max(activeIndex - 1, 0);
    }
    event.preventDefault();
    options[nextIndex]?.focus();
  }, []);

  const handleSelect = useCallback(
    (agent: AgentSelectorAgent) => {
      if (disabled) {
        return;
      }
      select(agent);
    },
    [disabled, select],
  );

  const handleClearSelection = useCallback(() => {
    if (disabled) {
      return;
    }
    select(null);
  }, [disabled, select]);

  const hasQuery = query.length > 0;
  const hasError = error !== null && error !== undefined;
  const showInitialLoading = isLoading && items.length === 0 && !hasError;
  const showEmpty = !isLoading && !hasError && items.length === 0;
  const summaryText = formatCount(labels.resultsSummary, totalItems);

  return (
    <section
      aria-labelledby={titleId}
      aria-describedby={hintId}
      aria-disabled={disabled || undefined}
      onKeyDown={handleRootKeyDown}
      className={cx(
        "flex w-full flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100",
        disabled && "opacity-70",
        className,
      )}
    >
      <header className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <h3
            id={titleId}
            className="text-sm font-semibold text-slate-900 dark:text-slate-100"
          >
            {labels.title}
          </h3>
          {directory.scopeLabel ? (
            <span className="inline-flex shrink-0 items-center truncate rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {directory.scopeLabel}
            </span>
          ) : null}
        </div>
        <p id={hintId} className="text-xs text-slate-500 dark:text-slate-400">
          {labels.scopeHint}
        </p>
      </header>

      <form role="search" onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400 dark:text-slate-500"
          >
            <SearchIcon />
          </span>
          <label htmlFor={inputId} className="sr-only">
            {labels.searchPlaceholder}
          </label>
          <input
            id={inputId}
            type="search"
            value={draft}
            disabled={disabled}
            autoComplete="off"
            spellCheck={false}
            placeholder={labels.searchPlaceholder}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleSearchKeyDown}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-slate-500 dark:focus-visible:ring-slate-500/60"
          />
        </div>
        <button
          type="submit"
          disabled={disabled}
          className="shrink-0 rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          {labels.searchAction}
        </button>
      </form>

      {selectedAgent ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
              {labels.selected}
            </span>
            <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
              {selectedAgent.displayName}
            </span>
            {selectedAgent.code ? (
              <span className="shrink-0 rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {selectedAgent.code}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleClearSelection}
            disabled={disabled}
            aria-label={labels.clear}
            title={labels.clear}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <CloseIcon />
            <span>{labels.clear}</span>
          </button>
        </div>
      ) : null}

      <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="max-h-80 min-h-[12rem] overflow-y-auto p-1">
          {items.length > 0 ? (
            <div
              id={listId}
              role="listbox"
              aria-label={labels.listLabel}
              aria-busy={isLoading || isLoadingMore}
              onKeyDown={handleListKeyDown}
              className="flex flex-col gap-0.5"
            >
              {items.map((agent, index) => {
                const isSelected = selectedAgent?.id === agent.id;
                return (
                  <button
                    key={agent.id}
                    type="button"
                    role="option"
                    id={`${listId}-option-${index}`}
                    aria-selected={isSelected}
                    aria-posinset={index + 1}
                    aria-setsize={totalItems > 0 ? totalItems : undefined}
                    disabled={disabled}
                    onClick={() => handleSelect(agent)}
                    className={cx(
                      "flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400 dark:focus-visible:ring-slate-500",
                      isSelected
                        ? "bg-slate-100 dark:bg-slate-800"
                        : "hover:bg-slate-50 dark:hover:bg-slate-900",
                      disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                    )}
                  >
                    <AgentAvatar agent={agent} />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {agent.displayName}
                        </span>
                        {agent.code ? (
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {agent.code}
                          </span>
                        ) : null}
                        {isSelected ? (
                          <span className="shrink-0 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white dark:bg-slate-100 dark:text-slate-900">
                            {labels.selected}
                          </span>
                        ) : null}
                      </div>
                      {agent.description ? (
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {agent.description}
                        </p>
                      ) : null}
                      {agent.status ||
                      agent.visibility ||
                      agent.ownerLabel ||
                      (agent.tags?.length ?? 0) > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {agent.status ? (
                            <MetaChip variant="status">
                              {labels.statusLabels?.[agent.status] ?? agent.status}
                            </MetaChip>
                          ) : null}
                          {agent.visibility ? (
                            <MetaChip variant="visibility">{agent.visibility}</MetaChip>
                          ) : null}
                          {agent.ownerLabel ? (
                            <MetaChip variant="tag">{agent.ownerLabel}</MetaChip>
                          ) : null}
                          {agent.tags?.map((tag) => (
                            <MetaChip key={tag} variant="tag">
                              {tag}
                            </MetaChip>
                          ))}
                        </div>
                      ) : null}
                      {renderMeta ? (
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {renderMeta(agent)}
                        </div>
                      ) : null}
                    </div>
                    {isSelected ? (
                      <span className="mt-1 shrink-0 text-slate-900 dark:text-slate-100">
                        <CheckIcon />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}

          {showInitialLoading ? <LoadingRow label={labels.loading} /> : null}

          {hasError && items.length === 0 ? (
            <ErrorPanel
              message={labels.error}
              retryLabel={labels.retry}
              onRetry={reload}
              disabled={disabled || isLoading}
            />
          ) : null}

          {showEmpty ? (
            <p
              role="status"
              className="px-3 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
            >
              {hasQuery ? labels.emptyForQuery : labels.empty}
            </p>
          ) : null}

          {hasError && items.length > 0 ? (
            <ErrorPanel
              message={labels.error}
              retryLabel={labels.retry}
              onRetry={reload}
              disabled={disabled || isLoading}
            />
          ) : null}
        </div>

        {hasMore ? (
          <div className="border-t border-slate-200 bg-slate-50/60 p-1 dark:border-slate-800 dark:bg-slate-900/40">
            <button
              type="button"
              onClick={loadMore}
              disabled={disabled || isLoadingMore}
              className="w-full rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isLoadingMore ? labels.loadingMore : labels.loadMore}
            </button>
          </div>
        ) : null}
      </div>

      <p aria-live="polite" className="sr-only">
        {isLoading || isLoadingMore || hasError ? "" : summaryText}
      </p>
    </section>
  );
}
