import { useCallback, useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from 'react';

import { useAgentAdminCopy, useAgentAdminLocale, type AgentAdminCopy } from './agentAdminCopy.ts';
import { AdminListPagination, DEFAULT_ADMIN_LIST_PAGE_SIZE } from './components/AdminListPagination.tsx';
import { ConfirmModal, SurfaceDrawer } from './components/SurfaceOverlay.tsx';
import {
  createExpertTeam,
  deleteExpertTeam,
  listExpertDivisions,
  listExpertCandidates,
  listExpertTeams,
  updateExpertTeam,
  type ExpertDivisionRecord,
  type ExpertRecord,
  type ExpertTeamRecord,
  type ExpertTeamUpsertRequest,
} from './agentsAdminService.ts';

const CELL_TEXT_CLASS = 'text-slate-700 dark:text-zinc-300';
const MUTED_TEXT_CLASS = 'text-xs text-zinc-500 dark:text-[#B4B7BE]';
const LINK_BUTTON_CLASS =
  'rounded-md border border-zinc-700 bg-zinc-800/60 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700/60';
const DANGER_BUTTON_CLASS =
  'rounded-md border border-red-900/70 bg-red-950/40 px-3 py-1.5 text-sm text-red-300 hover:bg-red-900/40';

/** Coordinator templates the backend accepts (`ai_expert_team` constraint). */
const COORDINATOR_TEMPLATE_IDS = ['general', 'product', 'technical', 'content', 'data', 'research'] as const;
type CoordinatorTemplateId = (typeof COORDINATOR_TEMPLATE_IDS)[number];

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
 * The team table and its loading, empty and failure states.
 *
 * Pure over its props so the admin contract tests can render it without a
 * transport: the panel below owns the fetch, the drawer and the delete
 * confirmation.
 */
export function ExpertTeamsTable({
  copy,
  teams,
  divisions,
  loading,
  error,
  onEdit,
  onDelete,
}: {
  copy: AgentAdminCopy;
  teams: readonly ExpertTeamRecord[];
  divisions: readonly ExpertDivisionRecord[];
  loading: boolean;
  error: string | null;
  onEdit: (team: ExpertTeamRecord) => void;
  onDelete: (team: ExpertTeamRecord) => void;
}) {
  const locale = useAgentAdminLocale() === 'en' ? 'en' : 'zh';
  const divisionName = (code: string | null | undefined): string => {
    if (code === null || code === undefined || code === '') {
      return copy.teams.table.crossDivision;
    }
    const division = divisions.find((row) => row.code === code);
    return division === undefined ? code : locale === 'en' ? division.nameEn : division.name;
  };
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
          <th>{copy.teams.table.category}</th>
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
            <td className={CELL_TEXT_CLASS}>{divisionName(team.divisionCode)}</td>
            <td className={CELL_TEXT_CLASS}>{team.goal}</td>
            <td className={CELL_TEXT_CLASS}>{team.members.length}</td>
            <td className={CELL_TEXT_CLASS}>{coordinatorLabel(team, copy)}</td>
            <td>
              <div className="flex items-center justify-end gap-2">
                <button type="button" className={LINK_BUTTON_CLASS} onClick={() => { onEdit(team) }}>
                  {copy.teams.table.edit}
                </button>
                <button type="button" className={DANGER_BUTTON_CLASS} onClick={() => { onDelete(team) }}>
                  {copy.teams.table.delete}
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** One member row of the team editor. */
type TeamMemberDraft = {
  expertSlug: string;
  duty: string;
  instructions: string;
};

/** Editable shape of one team; every array is edited as text or rows. */
type TeamDraft = {
  teamId: string;
  divisionCode: string;
  name: string;
  description: string;
  tags: string;
  goal: string;
  constraints: string;
  deliveryRequirements: string;
  examples: string;
  coordinatorMode: 'template' | 'custom';
  coordinatorTemplateId: CoordinatorTemplateId;
  coordinatorPrompt: string;
  allowedRoleCodes: string;
  members: TeamMemberDraft[];
};

function emptyTeamDraft(): TeamDraft {
  return {
    teamId: '',
    divisionCode: '',
    name: '',
    description: '',
    tags: '',
    goal: '',
    constraints: '',
    deliveryRequirements: '',
    examples: '',
    coordinatorMode: 'template',
    coordinatorTemplateId: 'general',
    coordinatorPrompt: '',
    allowedRoleCodes: '',
    members: [],
  };
}

function teamDraftFromRecord(team: ExpertTeamRecord): TeamDraft {
  return {
    teamId: team.teamId,
    divisionCode: team.divisionCode ?? '',
    name: team.name,
    description: team.description,
    tags: team.tags.join(', '),
    goal: team.goal,
    constraints: team.constraints,
    deliveryRequirements: team.deliveryRequirements,
    examples: team.examples.join('\n'),
    coordinatorMode: team.coordinatorMode === 'custom' ? 'custom' : 'template',
    coordinatorTemplateId: COORDINATOR_TEMPLATE_IDS.includes(
      team.coordinatorTemplateId as CoordinatorTemplateId,
    )
      ? (team.coordinatorTemplateId as CoordinatorTemplateId)
      : 'general',
    coordinatorPrompt: team.coordinatorPrompt,
    allowedRoleCodes: (team.allowedRoleCodes ?? []).join(', '),
    members: team.members.map((member) => ({
      expertSlug: member.expertSlug,
      duty: member.duty,
      instructions: member.instructions,
    })),
  };
}

/** Split a comma or newline separated text field into trimmed entries. */
function splitList(value: string): string[] {
  return value
    .split(/[,\n]/u)
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
}

function toTeamRequest(draft: TeamDraft): ExpertTeamUpsertRequest {
  const teamId = draft.teamId.trim();
  return {
    ...(teamId === '' ? {} : { teamId }),
    divisionCode: draft.divisionCode.trim(),
    name: draft.name.trim(),
    description: draft.description.trim(),
    tags: splitList(draft.tags),
    goal: draft.goal.trim(),
    constraints: draft.constraints.trim(),
    deliveryRequirements: draft.deliveryRequirements.trim(),
    examples: splitList(draft.examples),
    coordinatorMode: draft.coordinatorMode,
    coordinatorTemplateId: draft.coordinatorTemplateId,
    coordinatorPrompt: draft.coordinatorMode === 'custom' ? draft.coordinatorPrompt.trim() : '',
    allowedRoleCodes: splitList(draft.allowedRoleCodes),
    members: draft.members.map((member) => ({
      expertSlug: member.expertSlug.trim(),
      duty: member.duty.trim(),
      instructions: member.instructions.trim(),
    })),
  };
}

/**
 * Whether the draft still misses a field the backend requires.
 *
 * The check runs before the request so an empty member row cannot reach the
 * server, where it would come back as a validation problem the operator would
 * have to map back onto a specific row.
 */
function isDraftInvalid(draft: TeamDraft): boolean {
  if (draft.teamId.trim() === '') return true;
  if (draft.name.trim() === '' || draft.description.trim() === '' || draft.goal.trim() === '') {
    return true;
  }
  if (draft.deliveryRequirements.trim() === '') return true;
  if (draft.coordinatorMode === 'custom' && draft.coordinatorPrompt.trim() === '') return true;
  if (draft.members.length === 0) return true;
  return draft.members.some(
    (member) =>
      member.expertSlug.trim() === '' ||
      member.duty.trim() === '' ||
      member.instructions.trim() === '',
  );
}

/**
 * One labelled row of the drawer body.
 *
 * The label sits in a fixed leading column beside the control so a stack of
 * fields reads as one aligned form; `stacked` keeps it above the control for a
 * field that needs the whole width.
 */
function Field({
  label,
  hint,
  children,
  layout = 'inline',
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  layout?: 'inline' | 'stacked';
}) {
  return (
    <label className={layout === 'stacked' ? 'admin-field--stacked' : 'admin-field--inline'}>
      <span className="text-xs font-medium text-zinc-400 dark:text-[#8A8E96]">{label}</span>
      {children}
      {hint ? <span className={MUTED_TEXT_CLASS}>{hint}</span> : null}
    </label>
  );
}

/**
 * Create/edit drawer of one expert team.
 *
 * The drawer owns the draft and the field layout only; the panel owns the
 * transport, the notices and the list refresh. Creating keeps the team id
 * editable (it is the business key), editing pins it because the backend
 * addresses the team by it.
 */
function ExpertTeamDrawer({
  copy,
  team,
  candidates,
  divisions,
  submitting,
  error,
  onClose,
  onSubmit,
}: {
  copy: AgentAdminCopy;
  team: ExpertTeamRecord | null;
  candidates: readonly ExpertRecord[];
  divisions: readonly ExpertDivisionRecord[];
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (request: ExpertTeamUpsertRequest) => void;
}) {
  const formId = useId();
  const locale = useAgentAdminLocale() === 'en' ? 'en' : 'zh';
  const creating = team === null;
  const [draft, setDraft] = useState<TeamDraft>(() =>
    team === null ? emptyTeamDraft() : teamDraftFromRecord(team),
  );
  const [invalid, setInvalid] = useState(false);

  const patchDraft = (patch: Partial<TeamDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setInvalid(false);
  };
  const patchMember = (index: number, patch: Partial<TeamMemberDraft>) => {
    setDraft((current) => ({
      ...current,
      members: current.members.map((member, position) =>
        position === index ? { ...member, ...patch } : member,
      ),
    }));
    setInvalid(false);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isDraftInvalid(draft)) {
      setInvalid(true);
      return;
    }
    onSubmit(toTeamRequest(draft));
  };

  const inputClass = 'admin-control';

  return (
    <SurfaceDrawer
      open
      title={team === null ? copy.teams.form.createTitle : copy.teams.form.editTitle(team.name)}
      description={
        creating
          ? copy.teams.form.description
          : `${copy.teams.form.description} · ${copy.teams.form.meta(team.teamId)}`
      }
      onClose={() => {
        if (!submitting) onClose();
      }}
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            className="admin-button admin-button--secondary"
            disabled={submitting}
            onClick={onClose}
          >
            {copy.teams.form.cancel}
          </button>
          <button
            type="submit"
            form={formId}
            className="admin-button admin-button--primary"
            disabled={submitting}
          >
            {submitting ? copy.teams.form.saving : copy.teams.form.save}
          </button>
        </div>
      }
    >
      <form id={formId} className="grid gap-4" onSubmit={submit}>
        {error === null ? null : (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}
        {invalid ? (
          <p role="alert" className="text-sm text-red-400">
            {copy.teams.form.invalid}
          </p>
        ) : null}

        <Field label={copy.teams.form.teamId} hint={copy.teams.form.teamIdHint}>
          <input
            className={inputClass}
            value={draft.teamId}
            placeholder={copy.teams.form.teamIdPlaceholder}
            disabled={!creating || submitting}
            onChange={(event) => { patchDraft({ teamId: event.target.value }) }}
            required
          />
        </Field>
        <Field label={copy.teams.form.category} hint={copy.teams.form.categoryHint}>
          <select
            className={inputClass}
            value={draft.divisionCode}
            disabled={submitting}
            onChange={(event) => { patchDraft({ divisionCode: event.target.value }) }}
          >
            <option value="">{copy.teams.form.categoryNone}</option>
            {divisions.map((division) => (
              <option key={division.code} value={division.code}>
                {locale === 'en' ? division.nameEn : division.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={copy.teams.form.name}>
          <input
            className={inputClass}
            value={draft.name}
            onChange={(event) => { patchDraft({ name: event.target.value }) }}
            required
          />
        </Field>
        <Field label={copy.teams.form.descriptionField} layout="stacked">
          <textarea
            className={inputClass}
            rows={2}
            value={draft.description}
            onChange={(event) => { patchDraft({ description: event.target.value }) }}
            required
          />
        </Field>
        <Field label={copy.teams.form.tags}>
          <input
            className={inputClass}
            value={draft.tags}
            onChange={(event) => { patchDraft({ tags: event.target.value }) }}
          />
        </Field>
        <Field label={copy.teams.form.goal} layout="stacked">
          <textarea
            className={inputClass}
            rows={3}
            value={draft.goal}
            onChange={(event) => { patchDraft({ goal: event.target.value }) }}
            required
          />
        </Field>
        <Field label={copy.teams.form.constraints} layout="stacked">
          <textarea
            className={inputClass}
            rows={2}
            value={draft.constraints}
            onChange={(event) => { patchDraft({ constraints: event.target.value }) }}
          />
        </Field>
        <Field label={copy.teams.form.delivery} layout="stacked">
          <textarea
            className={inputClass}
            rows={2}
            value={draft.deliveryRequirements}
            onChange={(event) => { patchDraft({ deliveryRequirements: event.target.value }) }}
            required
          />
        </Field>
        <Field label={copy.teams.form.examples} layout="stacked">
          <textarea
            className={inputClass}
            rows={3}
            value={draft.examples}
            onChange={(event) => { patchDraft({ examples: event.target.value }) }}
          />
        </Field>

        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-zinc-400 dark:text-[#8A8E96]">{copy.teams.form.coordinatorMode}</span>
          <div className="admin-segmented" role="group" aria-label={copy.teams.form.coordinatorMode}>
            {(['template', 'custom'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className="admin-segmented__item"
                aria-pressed={draft.coordinatorMode === mode}
                disabled={submitting}
                onClick={() => { patchDraft({ coordinatorMode: mode }) }}
              >
                {mode === 'template'
                  ? copy.teams.form.coordinatorModeTemplate
                  : copy.teams.form.coordinatorModeCustom}
              </button>
            ))}
          </div>
        </div>
        {draft.coordinatorMode === 'template' ? (
          <Field label={copy.teams.form.coordinatorTemplate}>
            <select
              className={inputClass}
              value={draft.coordinatorTemplateId}
              disabled={submitting}
              onChange={(event) => {
                patchDraft({ coordinatorTemplateId: event.target.value as CoordinatorTemplateId });
              }}
            >
              {COORDINATOR_TEMPLATE_IDS.map((templateId) => (
                <option key={templateId} value={templateId}>
                  {copy.teams.coordinator.templates[templateId]}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <Field label={copy.teams.form.coordinatorPrompt} hint={copy.teams.form.coordinatorPromptHint} layout="stacked">
            <textarea
              className={inputClass}
              rows={4}
              value={draft.coordinatorPrompt}
              disabled={submitting}
              onChange={(event) => { patchDraft({ coordinatorPrompt: event.target.value }) }}
              required
            />
          </Field>
        )}

        <Field label={copy.teams.form.roles} hint={copy.teams.form.rolesHint}>
          <input
            className={inputClass}
            value={draft.allowedRoleCodes}
            disabled={submitting}
            onChange={(event) => { patchDraft({ allowedRoleCodes: event.target.value }) }}
          />
        </Field>

        <div className="grid gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400 dark:text-[#8A8E96]">{copy.teams.form.members}</span>
            <button
              type="button"
              className={LINK_BUTTON_CLASS}
              disabled={submitting}
              onClick={() => {
                patchDraft({
                  members: [...draft.members, { expertSlug: '', duty: '', instructions: '' }],
                });
              }}
            >
              {copy.teams.form.addMember}
            </button>
          </div>
          <p className={MUTED_TEXT_CLASS}>{copy.teams.form.membersHint}</p>
          {draft.members.length === 0 ? (
            <p className={MUTED_TEXT_CLASS}>{copy.teams.form.invalid}</p>
          ) : null}
          {draft.members.map((member, index) => {
            const known = candidates.some((candidate) => candidate.slug === member.expertSlug);
            return (
              <div
                key={`${member.expertSlug}-${index}`}
                className="grid gap-2 rounded-md border border-zinc-800 bg-zinc-900/60 p-3"
              >
                <div className="grid gap-2 md:grid-cols-2">
                  <Field label={copy.teams.form.memberExpert}>
                    <select
                      className={inputClass}
                      value={member.expertSlug}
                      disabled={submitting}
                      onChange={(event) => { patchMember(index, { expertSlug: event.target.value }) }}
                      required
                    >
                      <option value="">—</option>
                      {known || member.expertSlug === '' ? null : (
                        <option value={member.expertSlug}>{member.expertSlug}</option>
                      )}
                      {candidates.map((candidate) => (
                        <option key={candidate.slug} value={candidate.slug}>
                          {candidate.name === '' ? candidate.slug : `${candidate.name} (${candidate.slug})`}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={copy.teams.form.memberDuty}>
                    <input
                      className={inputClass}
                      value={member.duty}
                      disabled={submitting}
                      onChange={(event) => { patchMember(index, { duty: event.target.value }) }}
                      required
                    />
                  </Field>
                </div>
                <Field label={copy.teams.form.memberInstructions} layout="stacked">
                  <textarea
                    className={inputClass}
                    rows={2}
                    value={member.instructions}
                    disabled={submitting}
                    onChange={(event) => { patchMember(index, { instructions: event.target.value }) }}
                    required
                  />
                </Field>
                <div className="flex justify-end">
                  <button
                    type="button"
                    className={DANGER_BUTTON_CLASS}
                    disabled={submitting}
                    onClick={() => {
                      patchDraft({
                        members: draft.members.filter((_item, position) => position !== index),
                      });
                    }}
                  >
                    {copy.teams.form.removeMember}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </form>
    </SurfaceDrawer>
  );
}

/**
 * Expert teams of the tenant (`/admin/agent`, the expert-team view).
 *
 * The catalog is maintenance, not a read-only mirror: the same two surfaces the
 * app offers (专家 and 专家团) must both be operable from the administration
 * console, so this view lists, creates, edits and deletes a team — copy,
 * coordinator settings, role visibility and the ordered member roster.
 */
export function ExpertTeamsPanel({ createSignal = 0 }: { createSignal?: number } = {}) {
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
  const [reloadNonce, setReloadNonce] = useState(0);
  const [drawer, setDrawer] = useState<{ team: ExpertTeamRecord | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpertTeamRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<ExpertRecord[]>([]);
  const [divisions, setDivisions] = useState<ExpertDivisionRecord[]>([]);
  const [divisionFilter, setDivisionFilter] = useState('');

  useEffect(() => {
    const handle = window.setTimeout(() => { setDebouncedKeyword(keyword.trim()) }, 250);
    return () => { window.clearTimeout(handle) };
  }, [keyword]);

  // The page toolbar owns the "new expert team" button (one control row above
  // the card), so the panel reacts to the page's click signal instead of
  // rendering a second copy of the action.
  useEffect(() => {
    if (createSignal === 0) return;
    setActionError(null);
    setNotice(null);
    setDrawer({ team: null });
  }, [createSignal]);

  useEffect(() => {
    let active = true;
    // Member pickers need the tenant catalog; a failure keeps the drawer usable
    // (the previous member slugs stay selectable) instead of blocking the page.
    listExpertCandidates()
      .then((experts) => {
        if (active) setCandidates(experts);
      })
      .catch(() => {
        if (active) setCandidates([]);
      });
    listExpertDivisions()
      .then((rows) => {
        if (active) setDivisions(rows);
      })
      .catch(() => {
        if (active) setDivisions([]);
      });
    return () => { active = false };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    listExpertTeams({
      page,
      pageSize,
      locale,
      ...(divisionFilter === '' ? {} : { division: divisionFilter }),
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
  }, [page, pageSize, debouncedKeyword, divisionFilter, reloadNonce, locale]);

  const reload = useCallback(() => { setReloadNonce((nonce) => nonce + 1) }, []);
  const openEdit = useCallback((team: ExpertTeamRecord) => {
    setActionError(null);
    setNotice(null);
    setDrawer({ team });
  }, []);
  const openDelete = useCallback((team: ExpertTeamRecord) => {
    setActionError(null);
    setNotice(null);
    setDeleteTarget(team);
  }, []);

  const submit = useCallback(
    async (request: ExpertTeamUpsertRequest) => {
      setSubmitting(true);
      setActionError(null);
      try {
        const target = drawer?.team ?? null;
        if (target === null) {
          const saved = await createExpertTeam(request);
          setNotice(copy.teams.notices.created(saved.name));
        } else {
          const saved = await updateExpertTeam(target.teamId, request);
          setNotice(copy.teams.notices.updated(saved.name));
        }
        setDrawer(null);
        reload();
      } catch (cause: unknown) {
        setActionError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        setSubmitting(false);
      }
    },
    [copy, drawer, reload],
  );

  const confirmDelete = useCallback(async () => {
    if (deleteTarget === null) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteExpertTeam(deleteTarget.teamId);
      setNotice(copy.teams.notices.deleted(deleteTarget.name));
      setDeleteTarget(null);
      // Deleting the last row of a page would otherwise leave an empty page.
      setTeams((current) => current.filter((team) => team.teamId !== deleteTarget.teamId));
      reload();
    } catch (cause: unknown) {
      setActionError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setDeleting(false);
    }
  }, [copy, deleteTarget, reload]);

  const totalLabel = useMemo(() => copy.teams.count(totalItems), [copy, totalItems]);

  return (
    <>
      {actionError === null ? null : (
        <div role="alert" className="admin-alert admin-alert--error">
          {actionError}
        </div>
      )}
      {notice === null ? null : (
        <div role="status" className="admin-alert admin-alert--success">
          {notice}
        </div>
      )}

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
            <label className="admin-field">
              <span className="admin-field__label">{copy.teams.filter.division}</span>
              <select
                className="admin-control"
                value={divisionFilter}
                onChange={(event) => {
                  setDivisionFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">{copy.teams.filter.allDivisions}</option>
                {divisions.map((division) => (
                  <option key={division.code} value={division.code}>
                    {locale === 'en-US' ? division.nameEn : division.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-3">
            <span className={MUTED_TEXT_CLASS}>{totalLabel}</span>
            <button
              type="button"
              className="admin-button admin-button--secondary"
              onClick={reload}
            >
              {copy.teams.table.refresh}
            </button>
          </div>
        </div>

        <div className="table-frame">
          <ExpertTeamsTable
            copy={copy}
            teams={teams}
            divisions={divisions}
            loading={loading}
            error={error}
            onEdit={openEdit}
            onDelete={openDelete}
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

      {drawer === null ? null : (
        <ExpertTeamDrawer
          // Remount per target so switching from one team to another never
          // leaves the previous draft on screen.
          key={drawer.team?.teamId ?? 'new-team'}
          copy={copy}
          team={drawer.team}
          candidates={candidates}
          divisions={divisions}
          submitting={submitting}
          error={actionError}
          onClose={() => { setDrawer(null) }}
          onSubmit={(request) => { void submit(request) }}
        />
      )}

      <ConfirmModal
        open={deleteTarget !== null}
        title={deleteTarget === null ? '' : copy.teams.confirm.title(deleteTarget.name)}
        description={copy.teams.confirm.description}
        confirmLabel={copy.teams.confirm.confirm}
        cancelLabel={copy.teams.confirm.cancel}
        busy={deleting}
        onConfirm={() => { void confirmDelete() }}
        onCancel={() => { setDeleteTarget(null) }}
      />
    </>
  );
}
