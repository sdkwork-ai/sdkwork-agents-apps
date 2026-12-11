/**
 * Paginated managed-agent list state.
 *
 * Two admin surfaces render the same managed catalog: the agent catalog itself
 * and the Agent visibility page. They differ in columns, actions and filters,
 * but not in how the page is requested, tracked and re-fetched — so that part
 * lives here once. Presentation stays in each page.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';

import { isBlank, trim } from '@sdkwork/utils';

import { listManagedAgents, type AgentListFilters } from './agentsAdminService.ts';
import { DEFAULT_ADMIN_LIST_PAGE_SIZE } from './components/AdminListPagination.tsx';
import type { AgentRecord } from '@sdkwork/agents-pc-core/sdk/agentsBackendSdkClient';

/**
 * Catalog filters a page narrows the request with.
 *
 * They map onto the management list query (`q`, `categoryCode`, `roleCodes`);
 * empty values mean "no filter", which is what an unfiltered toolbar holds.
 */
export interface ManagedAgentListFilter {
  keyword?: string;
  categoryCode?: string;
  /** Sorted, comma-joined IAM role codes of the operator (`My roles` scope). */
  roleCodes?: string;
  /** Lifecycle narrowing for the backend-admin listing. */
  status?: string;
}

export interface ManagedAgentListState {
  /** Rows of the current page. */
  records: AgentRecord[];
  /** Replaces one row in place, for an optimistic write of the current page. */
  replaceRecord(record: AgentRecord): void;
  loading: boolean;
  error: string | null;
  clearError(): void;
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  setPage(page: number): void;
  /** Changes the page size and returns to the first page. */
  changePageSize(pageSize: number): void;
  /** Incremented on every successful reload; other page data can depend on it. */
  revision: number;
  reload(): void;
}

/**
 * Requests one page of the managed catalog and tracks its pagination.
 *
 * A filter or page-size change can leave the active page past the last page the
 * backend still serves (for example after rows are archived); the page is
 * clamped here so the footer and the request stay in agreement.
 */
export function useManagedAgentList(
  filter: ManagedAgentListFilter = {},
): ManagedAgentListState {
  const keyword = filter.keyword ?? '';
  const categoryCode = filter.categoryCode ?? '';
  const roleCodes = filter.roleCodes ?? '';
  const status = filter.status ?? '';

  const [records, setRecords] = useState<AgentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_LIST_PAGE_SIZE);
  const [totalItems, setTotalItems] = useState(0);
  const [revision, setRevision] = useState(0);

  const listFilters = useMemo<AgentListFilters>(
    () => ({
      page,
      pageSize,
      ...(isBlank(trim(keyword)) ? {} : { q: trim(keyword) }),
      ...(isBlank(trim(categoryCode)) ? {} : { categoryCode: trim(categoryCode) }),
      ...(isBlank(trim(roleCodes)) ? {} : { roleCodes }),
      ...(isBlank(trim(status))
        ? {}
        : { status: trim(status) as NonNullable<AgentListFilters>['status'] }),
    }),
    [page, pageSize, keyword, categoryCode, roleCodes, status],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    listManagedAgents(listFilters)
      .then((result) => {
        if (!active) return;
        setRecords(result.items);
        setTotalItems(Number(result.pageInfo.totalItems ?? result.items.length));
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : String(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [listFilters, revision]);

  const totalPages = Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const replaceRecord = useCallback((record: AgentRecord) => {
    setRecords((rows) => rows.map((row) => (row.agentId === record.agentId ? record : row)));
  }, []);

  const changePageSize = useCallback((nextPageSize: number) => {
    setPageSize(nextPageSize);
    setPage(1);
  }, []);

  const reload = useCallback(() => {
    setRevision((token) => token + 1);
  }, []);

  return {
    records,
    replaceRecord,
    loading,
    error,
    clearError: () => setError(null),
    page,
    pageSize,
    totalItems,
    totalPages,
    setPage,
    changePageSize,
    revision,
    reload,
  };
}
