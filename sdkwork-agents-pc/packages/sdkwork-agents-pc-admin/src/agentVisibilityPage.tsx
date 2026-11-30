import { useCallback, useEffect, useRef, useState } from 'react';

import type {
  AgentRecord,
  AgentVisibilityPolicy,
} from '@sdkwork/agents-pc-core/sdk/agentsBackendSdkClient';

import { useAgentAdminCopy } from './agentAdminCopy.ts';
import { agentStatusLabel, agentVisibilityLabel } from './agentAdminLabels.ts';
import { AgentVisibilityDrawer } from './agentVisibilityDrawer.tsx';
import {
  getAgentVisibilityPolicy,
  retrieveManagedAgent,
  updateAgentVisibilityPolicy,
} from './agentsAdminService.ts';
import { AdminListPagination } from './components/AdminListPagination.tsx';
import { useManagedAgentList } from './useManagedAgentList.ts';

export interface AgentVisibilityPageProps {
  /**
   * Agent a host deep link points at.
   *
   * A host that links "manage the visibility of this agent" passes its id here
   * and the page opens that agent's drawer once. Omit it for the plain
   * governance list.
   */
  initialAgentId?: string;
  /** Tenant IAM role catalog supplied by the host. */
  assignableRoles?: readonly { code: string; label: string }[];
}

/**
 * Independent governance surface for agent reachability.
 *
 * It exists as its own page on purpose: creating an agent is a content action,
 * while deciding who may reach it is an access decision with a different
 * audience and a different review cadence. Keeping the two apart means the
 * creation flow (shared with the app surface) carries no admin-only controls,
 * and this page can evolve — more scopes, role catalogs, bulk grants — without
 * touching creation.
 *
 * The page reuses the shared managed-catalog list state
 * ({@link useManagedAgentList}) and owns only its governance columns; the
 * drawer owns the two governance fields. Neither knows how the host routes.
 */
export function AgentVisibilityPage({
  initialAgentId,
  assignableRoles,
}: AgentVisibilityPageProps = {}) {
  const copy = useAgentAdminCopy();
  const [notice, setNotice] = useState<string | null>(null);
  /** Failure of the deep link or of a governance write. */
  const [actionError, setActionError] = useState<string | null>(null);
  const [keyword, setKeyword] = useState('');
  const [editing, setEditing] = useState<AgentRecord | null>(null);
  const [policy, setPolicy] = useState<AgentVisibilityPolicy | null>(null);
  const [policySaving, setPolicySaving] = useState(false);
  /** A deep link is honoured once; afterwards the drawer is the page's own state. */
  const deepLinkHandledRef = useRef(false);

  const list = useManagedAgentList({ keyword });
  const { replaceRecord } = list;
  const error = actionError ?? list.error;

  useEffect(() => {
    let active = true;
    getAgentVisibilityPolicy()
      .then((record) => {
        if (active) setPolicy(record);
      })
      .catch((cause: unknown) => {
        if (active) {
          setActionError(cause instanceof Error ? cause.message : String(cause));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function toggleRoleRestriction(enabled: boolean) {
    if (!policy) return;
    setPolicySaving(true);
    setActionError(null);
    try {
      setPolicy(
        await updateAgentVisibilityPolicy({
          roleRestrictionEnabled: enabled,
          expectedVersion: policy.version,
        }),
      );
    } catch (cause: unknown) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPolicySaving(false);
    }
  }

  useEffect(() => {
    if (!initialAgentId || deepLinkHandledRef.current) return undefined;
    deepLinkHandledRef.current = true;
    let active = true;
    retrieveManagedAgent(initialAgentId)
      .then((record) => {
        if (active) setEditing(record);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setActionError(cause instanceof Error ? cause.message : String(cause));
      });
    return () => {
      active = false;
    };
  }, [initialAgentId]);

  const handleSaved = useCallback(
    (saved: AgentRecord) => {
      setEditing(null);
      setNotice(copy.visibilityPage.saved(saved.displayName));
      // The write returns the new record; patch the row instead of paying for a
      // refetch of the page the operator is looking at.
      replaceRecord(saved);
    },
    [copy, replaceRecord],
  );

  return (
    <section className="embedded-fill-page">
      <header className="admin-page-header">
        <div>
          <h1 className="admin-page-header__title">{copy.visibilityPage.title}</h1>
          <p className="admin-page-header__description">{copy.visibilityPage.description}</p>
        </div>
      </header>

      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {copy.visibilityPage.policy.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              {!policy
                ? copy.visibilityPage.policy.loading
                : policy.roleRestrictionEnabled
                  ? copy.visibilityPage.policy.on
                  : copy.visibilityPage.policy.off}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={policy?.roleRestrictionEnabled ?? false}
              disabled={!policy || policySaving}
              onChange={(event) => {
                void toggleRoleRestriction(event.target.checked);
              }}
            />
            <span>
              {policySaving
                ? copy.visibilityPage.policy.saving
                : copy.visibilityPage.policy.toggle}
            </span>
          </label>
        </div>
      </div>

      {error ? (
        <div role="alert" className="admin-alert admin-alert--error">
          {copy.errors.requestFailed(error)}
        </div>
      ) : null}
      {notice ? (
        <div role="status" className="admin-alert admin-alert--success">
          {notice}
        </div>
      ) : null}

      <div className="data-surface">
        <div className="admin-list-toolbar">
          <div className="admin-list-toolbar__filters">
            <label className="admin-field admin-field--search">
              <span className="admin-field__label">{copy.visibilityPage.searchLabel}</span>
              <input
                className="admin-control"
                value={keyword}
                onChange={(event) => {
                  setKeyword(event.target.value);
                  list.setPage(1);
                }}
                placeholder={copy.visibilityPage.searchPlaceholder}
              />
            </label>
          </div>
        </div>

        <div className="table-frame">
          {list.loading ? (
            <p className="admin-list-state">{copy.visibilityPage.loading}</p>
          ) : list.records.length === 0 ? (
            <p className="admin-list-state">{copy.visibilityPage.empty}</p>
          ) : (
            <table className="admin-list-table">
              <thead>
                <tr>
                  <th>{copy.table.agent}</th>
                  <th>{copy.table.visibility}</th>
                  <th>{copy.visibilityPage.rolesColumn}</th>
                  <th>{copy.table.status}</th>
                  <th>{copy.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {list.records.map((record) => (
                  <tr key={record.agentId}>
                    <td>
                      <div className="font-medium text-slate-900 dark:text-zinc-100">
                        {record.displayName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-zinc-400">
                        {record.agentId}
                      </div>
                    </td>
                    <td className="text-slate-700 dark:text-zinc-300">
                      {agentVisibilityLabel(copy, record.visibility)}
                    </td>
                    <td className="text-slate-700 dark:text-zinc-300">
                      {record.allowedRoleCodes.length === 0
                        ? copy.visibilityPage.allRoles
                        : copy.visibilityPage.roleCount(record.allowedRoleCodes.length)}
                    </td>
                    <td className="text-slate-700 dark:text-zinc-300">
                      {agentStatusLabel(copy, record.status)}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="admin-button admin-button--secondary"
                        onClick={() => setEditing(record)}
                      >
                        {copy.visibilityPage.edit}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {list.records.length > 0 ? (
          <AdminListPagination
            copy={copy.pagination}
            disabled={list.loading}
            hasNextPage={list.page < list.totalPages}
            itemCount={list.records.length}
            onPageChange={list.setPage}
            onPageSizeChange={list.changePageSize}
            page={list.page}
            pageSize={list.pageSize}
            totalItems={list.totalItems}
          />
        ) : null}
      </div>

      <AgentVisibilityDrawer
        record={editing}
        assignableRoles={assignableRoles}
        onClose={() => setEditing(null)}
        onSaved={handleSaved}
      />
    </section>
  );
}
