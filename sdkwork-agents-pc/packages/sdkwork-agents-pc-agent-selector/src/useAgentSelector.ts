import { useCallback, useEffect, useRef, useState } from "react";

import type {
  AgentSelectorAgent,
  AgentSelectorDirectory,
  AgentSelectorQuery,
} from "./types";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 200;

function normalizePageSize(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1) {
    return DEFAULT_PAGE_SIZE;
  }
  return Math.min(Math.floor(value), MAX_PAGE_SIZE);
}

function normalizePageNumber(value: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1) {
    return fallback;
  }
  return Math.floor(value);
}

function normalizeTotalItems(value: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return Math.max(Math.floor(value), fallback);
}

function isAbortError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  return (error as { name?: unknown }).name === "AbortError";
}

function mergeAgentItems(
  previous: readonly AgentSelectorAgent[],
  incoming: readonly AgentSelectorAgent[],
  append: boolean,
): readonly AgentSelectorAgent[] {
  if (!append) {
    return [...incoming];
  }
  const seen = new Set(previous.map((agent) => agent.id));
  const merged = [...previous];
  for (const agent of incoming) {
    if (seen.has(agent.id)) {
      continue;
    }
    seen.add(agent.id);
    merged.push(agent);
  }
  return merged;
}

/** Options accepted by {@link useAgentSelector}. */
export interface UseAgentSelectorOptions {
  /** Injected directory. Pass a stable reference (memoized) to avoid reload loops. */
  directory: AgentSelectorDirectory;
  /** Requested page size; defaults to 20 and is clamped to 200. */
  pageSize?: number;
  /** Keyword used for the first load and after a directory reset. */
  initialQuery?: string;
  /** Optional fixed status filter forwarded to the directory. */
  status?: string;
  /** Load the first page automatically; defaults to `true`. */
  autoLoad?: boolean;
  /** Controlled selection. Leave `undefined` to let the hook own the selection. */
  value?: AgentSelectorAgent | null;
  /** Selection change callback; fired for user selection and for `select(null)`. */
  onChange?: (agent: AgentSelectorAgent | null) => void;
}

/** Headless state returned by {@link useAgentSelector}. */
export interface UseAgentSelectorState {
  items: readonly AgentSelectorAgent[];
  totalItems: number;
  /** Last page reported by the directory (1-based). */
  page: number;
  pageSize: number;
  /** `true` while another page can still be fetched. */
  hasMore: boolean;
  /** Committed keyword of the current result set. */
  query: string;
  isLoading: boolean;
  isLoadingMore: boolean;
  /** Rejection of the last request when it was not a cancellation; `null` otherwise. */
  error: unknown;
  selectedAgent: AgentSelectorAgent | null;
  /** Commit a keyword and load page 1. */
  search: (q: string) => void;
  /** Re-load page 1 with the current keyword, discarding loaded pages. */
  reload: () => void;
  /** Append the next page; no-op while loading, when exhausted, or before a load. */
  loadMore: () => void;
  /** Set or clear (with `null`) the selected agent. */
  select: (agent: AgentSelectorAgent | null) => void;
}

/**
 * Headless agent-selection state machine.
 *
 * Race safety: every request takes a monotonically increasing sequence number
 * plus its own `AbortController`; a response is only committed when it is
 * still the newest request, its controller was not aborted, and the component
 * is still mounted. A rejected `directory.list` is never swallowed: it is
 * either a cancellation (ignored on purpose) or exposed through `error`.
 */
export function useAgentSelector(
  options: UseAgentSelectorOptions,
): UseAgentSelectorState {
  const {
    directory,
    pageSize: pageSizeOption,
    initialQuery,
    status,
    autoLoad = true,
    value,
    onChange,
  } = options;

  const pageSize = normalizePageSize(pageSizeOption);

  const [items, setItems] = useState<readonly AgentSelectorAgent[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [query, setQuery] = useState(() => (initialQuery ?? "").trim());
  const [isLoading, setIsLoading] = useState(autoLoad);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [internalSelected, setInternalSelected] = useState<AgentSelectorAgent | null>(
    null,
  );

  const itemsRef = useRef<readonly AgentSelectorAgent[]>([]);
  const mountedRef = useRef(true);
  const requestSequenceRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSequenceRef.current += 1;
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, []);

  const commitItems = useCallback((next: readonly AgentSelectorAgent[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const runLoad = useCallback(
    async (targetPage: number, append: boolean, keyword: string): Promise<void> => {
      const sequence = requestSequenceRef.current + 1;
      requestSequenceRef.current = sequence;
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
        setError(null);
      }

      const request: AgentSelectorQuery = {
        page: targetPage,
        pageSize,
        q: keyword.length > 0 ? keyword : undefined,
        status: typeof status === "string" && status.length > 0 ? status : undefined,
      };

      try {
        const result = await directory.list(request);
        if (
          !mountedRef.current ||
          sequence !== requestSequenceRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        const received = Array.isArray(result.items) ? result.items : [];
        const previous = append ? itemsRef.current : [];
        const next = mergeAgentItems(previous, received, append);
        const resolvedTotal = normalizeTotalItems(result.totalItems, next.length);
        // A page that adds nothing (all duplicates) must end pagination,
        // otherwise the load-more affordance would loop without progress.
        const progressed = next.length > previous.length;

        commitItems(next);
        setTotalItems(resolvedTotal);
        setPage(normalizePageNumber(result.page, targetPage));
        setHasMore(received.length > 0 && progressed && next.length < resolvedTotal);
        if (append) {
          setError(null);
        }
      } catch (loadError) {
        if (
          !mountedRef.current ||
          sequence !== requestSequenceRef.current ||
          controller.signal.aborted
        ) {
          return;
        }
        if (isAbortError(loadError)) {
          return;
        }
        setError(loadError);
        if (!append) {
          commitItems([]);
          setTotalItems(0);
          setHasMore(false);
        }
      } finally {
        if (mountedRef.current && sequence === requestSequenceRef.current) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [commitItems, directory, pageSize, status],
  );

  const resetList = useCallback(() => {
    commitItems([]);
    setTotalItems(0);
    setPage(1);
    setHasMore(false);
    setError(null);
  }, [commitItems]);

  const search = useCallback(
    (nextQuery: string) => {
      const keyword = nextQuery.trim();
      setQuery(keyword);
      resetList();
      void runLoad(1, false, keyword);
    },
    [resetList, runLoad],
  );

  const reload = useCallback(() => {
    resetList();
    void runLoad(1, false, query);
  }, [query, resetList, runLoad]);

  const loadMore = useCallback(() => {
    if (isLoading || isLoadingMore || !hasMore) {
      return;
    }
    void runLoad(page + 1, true, query);
  }, [hasMore, isLoading, isLoadingMore, page, query, runLoad]);

  const select = useCallback(
    (agent: AgentSelectorAgent | null) => {
      if (value === undefined) {
        setInternalSelected(agent);
      }
      onChangeRef.current?.(agent);
    },
    [value],
  );

  // Directory / page-size / status / initial-keyword changes start a new
  // result set instead of appending to a list that belongs to another scope.
  useEffect(() => {
    const keyword = (initialQuery ?? "").trim();
    setQuery(keyword);
    resetList();
    if (autoLoad) {
      void runLoad(1, false, keyword);
    }
  }, [autoLoad, initialQuery, resetList, runLoad]);

  return {
    items,
    totalItems,
    page,
    pageSize,
    hasMore,
    query,
    isLoading,
    isLoadingMore,
    error,
    selectedAgent: value === undefined ? internalSelected : value,
    search,
    reload,
    loadMore,
    select,
  };
}
