import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAgentAdminCopy, useAgentAdminLocale, type AgentAdminCopy } from './agentAdminCopy.ts';
import { SurfaceDrawer } from './components/SurfaceOverlay.tsx';
import {
  AdminListPagination,
  DEFAULT_ADMIN_LIST_PAGE_SIZE,
} from './components/AdminListPagination.tsx';
import { listExpertTeams, updateExpertTeamRoles, type ExpertTeamRecord } from './agentsAdminService.ts';

const CELL_TEXT_CLASS = 'text-slate-700 dark:text-zinc-300';
const MUTED_TEXT_CLASS = 'text-xs text-zinc-500';
const LINK_BUTTON_CLASS =
  'rounded-md border border-zinc-700 bg-zinc-800/60 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700/60';

/** Human label of one coordinator mode plus its template, if any. */
function coordinatorLabel(
  team: Pick<ExpertTeamRecord, 'coordinatorMode' | 'coordinatorTemplateId'>,
  copy: AgentAdminCopy,
): string {
  const mode =
    team.coordinatorMode === 'custom' ? copy.teams.coordinator.custom : copy.teams.coordinator.template;
  if (team.coordinatorMode === 'custom') return mode;
  return `${mode} · ${copy.teams.coordinator.templates[team.coordinatorTemplateId]}`;
}

/**
 * The role codes the backend serves on a team record.
 *
 * The generated transport type predates the field (the catalog spec, not this
 * client, owns the schema), so the response is read through this narrow view
 * instead of widening the shared SDK type by hand. An absent field means the
 * tenant has not assigned roles, which is the "all roles" case.
 */
function teamRoleCodes(team: ExpertTeamRecord): readonly string[] {
  const codes = (team as ExpertTeamRecord & { readonly allowedRoleCodes?: unknown }).allowedRoleCodes
  return Array.isArray(codes) ? codes.filter((code): code is string => typeof code === 'string') : []
}

/**
 * The team table and its loading, empty and failure states.
 *
 * Pure over its props so the admin contract tests can render it without a
 * transport: the panel below owns the fetch and the drawer.
 */
export function ExpertTeamsTable({
  copy,
  teams,
  loading,
  error,
  onView,
}: {
  copy: AgentAdminCopy;
  teams: readonly ExpertTeamRecord[];
  loading: boolean;
  error: string | null;
  onView: (team: ExpertTeamRecord) => void;
}) {
  if (loading) {
    return <p className="admin-list-state">{copy.teams.table.loading}</p>;
  }
  if (error !== null) {
    return (
      <div className="admin-list-state" role="alert">
        <p>{copy.teams.table.failed}</p>
        <p className={MUTED_TEXT_CLASS}>{error}</p>
      </div>
    );
  }
  if (teams.length === 0) {
    return (
      <div className="admin-list-state">
        <p>{copy.teams.table.empty}</p>
      </div>
    );
  }
  return (
    <table className="admin-list-table">
      <thead>
        <tr>
          <th>{copy.teams.table.team}</th>
          <th>{copy.teams.table.goal}</th>
          <th>{copy.teams.table.members}</th>
          <th>{copy.teams.table.coordinator}</th>
          <th>{copy.teams.table.actions}</th>
        </tr>
      </thead>
      <tbody>
        {teams.map((team) => (
          <tr key={team.teamId}>
            <td>
              <div className="font-medium text-slate-900 dark:text-zinc-100">{team.name}</div>
              <div className="font-mono text-xs text-slate-500 dark:text-zinc-400">{team.teamId}</div>
            </td>
            <td className={CELL_TEXT_CLASS}>{team.goal}</td>
            <td className={CELL_TEXT_CLASS}>{team.members.length}</td>
            <td className={CELL_TEXT_CLASS}>{coordinatorLabel(team, copy)}</td>
            <td>
              <div className="flex items-center justify-end gap-2">
                <button type="button" className={LINK_BUTTON_CLASS} onClick={() => { onView(team) }}>
                  {copy.teams.table.view}
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** One labelled row of the team drawer. */
function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className={MUTED_TEXT_CLASS}>{label}</dt>
      <dd className="text-sm text-slate-800 dark:text-zinc-200">{children}</dd>
    </>
  );
}

/**
 * Expert teams of the tenant (`/admin/agent`, the expert-team view).
 *
 * The catalog is seeded and read-only, so this view lists and explains a team
 * instead of editing it: the same two surfaces the app offers (专家 and 专家团)
 * must both be inspectable from the administration console. The detail mirrors
 * the market's team dialog — goal, shared constraints, delivery requirement,
 * coordinator mode with its prompt, and the member roster with duties.
 */
export function ExpertTeamsPanel() {
  const copy = useAgentAdminCopy();
  const locale = useAgentAdminLocale() === 'en' ? 'en-US' : 'zh-CN';
  const [teams, setTeams] = useState<ExpertTeamRecord[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_ADMIN_LIST_PAGE_SIZE);
  const [totalItems, setTotalItems] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ExpertTeamRecord | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [rolesDraft, setRolesDraft] = useState('');
  const [rolesSaving, setRolesSaving] = useState(false);
  const [rolesNotice, setRolesNotice] = useState<string | null>(null);

  useEffect(() => {
    setRolesDraft(selected === null ? '' : teamRoleCodes(selected).join(', '));
    setRolesNotice(null);
  }, [selected]);

  const saveRoles = useCallback(async () => {
    if (selected === null) return;
    const codes = rolesDraft
      .split(/[,\s]+/u)
      .map((code) => code.trim())
      .filter((code) => code !== '');
    setRolesSaving(true);
    setRolesNotice(null);
    try {
      const updated = await updateExpertTeamRoles(selected.teamId, codes);
      setSelected(updated);
      setTeams((current) => current.map((team) => (team.teamId === updated.teamId ? updated : team)));
      setRolesNotice(copy.teams.detail.rolesSaved);
    } catch (cause) {
      setRolesNotice(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setRolesSaving(false);
    }
  }, [selected, rolesDraft, copy]);


  useEffect(() => {
    const handle = window.setTimeout(() => { setDebouncedKeyword(keyword.trim()) }, 250);
    return () => { window.clearTimeout(handle) };
  }, [keyword]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    listExpertTeams({
      page,
      pageSize,
      locale,
      ...(debouncedKeyword === '' ? {} : { q: debouncedKeyword }),
    })
      .then((data) => {
        if (!active) return;
        setTeams(data.items);
        // The wire type carries int64 as a string.
        setTotalItems(Number(data.pageInfo.totalItems ?? 0));
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : String(cause));
        setLoading(false);
      });
    return () => { active = false };
  }, [page, pageSize, debouncedKeyword, reloadNonce, locale]);

  const closeDrawer = useCallback(() => { setSelected(null) }, []);
  const openTeam = useCallback((team: ExpertTeamRecord) => { setSelected(team) }, []);
  const totalLabel = useMemo(() => copy.teams.count(totalItems), [copy, totalItems]);

  return (
    <>
      <header className="admin-page-header">
        <div>
          <h1 className="admin-page-header__title">{copy.teams.title}</h1>
          <p className="admin-page-header__description">{copy.teams.description}</p>
        </div>
      </header>

      <div className="data-surface">
        <div className="admin-list-toolbar">
          <div className="admin-list-toolbar__filters">
            <label className="admin-field admin-field--search">
              <span className="admin-field__label">{copy.teams.searchLabel}</span>
              <input
                className="admin-control"
                value={keyword}
                placeholder={copy.teams.searchPlaceholder}
                onChange={(event) => {
                  setKeyword(event.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>
          <div className="flex items-center gap-3">
            <span className={MUTED_TEXT_CLASS}>{totalLabel}</span>
            <button
              type="button"
              className="admin-button admin-button--secondary"
              onClick={() => { setReloadNonce((nonce) => nonce + 1) }}
            >
              {copy.teams.table.refresh}
            </button>
          </div>
        </div>

        <div className="table-frame">
          <ExpertTeamsTable
            copy={copy}
            teams={teams}
            loading={loading}
            error={error}
            onView={openTeam}
          />
        </div>

        <AdminListPagination
          copy={copy.pagination}
          disabled={loading}
          hasNextPage={page * pageSize < totalItems}
          itemCount={teams.length}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(Number(next));
            setPage(1);
          }}
          page={page}
          pageSize={pageSize}
          totalItems={totalItems}
        />
      </div>

      <SurfaceDrawer
        open={selected !== null}
        title={selected === null ? copy.teams.detail.title : selected.name}
        description={copy.teams.detail.description}
        onClose={closeDrawer}
        footer={(
          <div className="flex items-center justify-end gap-2">
            {rolesNotice === null ? null : (
              <span className={MUTED_TEXT_CLASS}>{rolesNotice}</span>
            )}
            <button
              type="button"
              className="admin-button admin-button--primary"
              disabled={rolesSaving || selected === null}
              onClick={() => { void saveRoles() }}
            >
              {rolesSaving ? copy.teams.detail.rolesSaving : copy.teams.detail.rolesSave}
            </button>
            <button type="button" className="admin-button admin-button--secondary" onClick={closeDrawer}>
              {copy.teams.detail.close}
            </button>
          </div>
        )}
      >
        {selected === null ? null : (
          <dl className="grid grid-cols-[8rem_1fr] gap-3 text-sm">
            <DetailRow label={copy.teams.table.team}>{selected.teamId}</DetailRow>
            <DetailRow label={copy.teams.detail.goal}>
              {selected.goal === '' ? copy.teams.detail.empty : selected.goal}
            </DetailRow>
            <DetailRow label={copy.teams.detail.constraints}>
              {selected.constraints === '' ? copy.teams.detail.empty : selected.constraints}
            </DetailRow>
            <DetailRow label={copy.teams.detail.delivery}>
              {selected.deliveryRequirements === ''
                ? copy.teams.detail.empty
                : selected.deliveryRequirements}
            </DetailRow>
            <DetailRow label={copy.teams.detail.coordinator}>
              {coordinatorLabel(selected, copy)}
            </DetailRow>
            {/* Role assignment is part of the catalog record the app market
                filters on, so the administrator edits it here. An empty list
                means every role; codes are comma- or space-separated. */}
            <DetailRow label={copy.teams.detail.roles}>
              <input
                className="admin-control"
                value={rolesDraft}
                placeholder={copy.teams.detail.allRoles}
                onChange={(event) => { setRolesDraft(event.target.value) }}
              />
              <p className={MUTED_TEXT_CLASS}>{copy.teams.detail.rolesHint}</p>
            </DetailRow>
            {selected.coordinatorMode === 'custom' && selected.coordinatorPrompt !== '' ? (
              <DetailRow label={copy.teams.detail.prompt}>
                <span className="whitespace-pre-wrap">{selected.coordinatorPrompt}</span>
              </DetailRow>
            ) : null}
            {selected.tags.length === 0 ? null : (
              <DetailRow label={copy.teams.detail.tags}>{selected.tags.join(' · ')}</DetailRow>
            )}
            <DetailRow label={copy.teams.detail.members}>
              <ul className="space-y-2">
                {selected.members.map((member) => (
                  <li key={member.expertSlug}>
                    <div className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                      {member.expertSlug}
                    </div>
                    <div className={CELL_TEXT_CLASS}>
                      {copy.teams.detail.memberRole}: {member.duty}
                    </div>
                    {member.instructions === '' ? null : (
                      <div className={MUTED_TEXT_CLASS}>
                        {copy.teams.detail.memberInstructions}: {member.instructions}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </DetailRow>
          </dl>
        )}
      </SurfaceDrawer>
    </>
  );
}
