import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';

import { trim } from '@sdkwork/utils';
import type {
  ExpertFeaturedShelfRecord,
  ExpertRecord,
  UpsertFeaturedShelfCommand,
} from '@sdkwork/agents-pc-core/sdk/agentsBackendSdkClient';

import {
  deleteExpertFeaturedShelf,
  listExpertFeaturedCandidates,
  listExpertFeaturedShelves,
  upsertExpertFeaturedShelf,
} from './agentsAdminService.ts';
import {
  expertFeaturedKindLabel,
  expertFeaturedVisibilityLabel,
  useExpertFeaturedCopy,
  type ExpertFeaturedCopy,
} from './expertFeaturedCopy.ts';
import { RoleMultiSelect } from './components/RoleMultiSelect.tsx';
import { ConfirmModal, SurfaceDrawer } from './components/SurfaceOverlay.tsx';

const INPUT_CLASS =
  'w-full rounded-md border border-zinc-700 bg-zinc-800/60 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-60 dark:placeholder:text-[#B4B7BE]';
const LABEL_TEXT_CLASS = 'text-xs font-medium text-zinc-400 dark:text-[#8A8E96]';
const SECONDARY_BUTTON_CLASS =
  'rounded-md border border-zinc-700 bg-zinc-800/60 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700/60 disabled:opacity-60';
const PRIMARY_BUTTON_CLASS =
  'rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60';
const DANGER_BUTTON_CLASS =
  'rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-60';

const VISIBILITY_OPTIONS = ['public', 'tenant', 'organization', 'private'] as const;
type Visibility = (typeof VISIBILITY_OPTIONS)[number];

type MemberDraft = {
  itemKey: string;
  displayName: string;
  displayDescription: string;
  installWithCollection: boolean;
};

type ShelfDraft = {
  shelfCode: string;
  kind: 'item' | 'collection';
  title: string;
  description: string;
  artworkUrl: string;
  sortOrder: number;
  visibility: Visibility;
  allowedRoleCodes: string[];
  members: MemberDraft[];
};

type ShelfWriteBody = Omit<UpsertFeaturedShelfCommand, 'scope' | 'shelfCode'>;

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
      <span className={LABEL_TEXT_CLASS}>{label}</span>
      {children}
      {hint ? <span className="text-xs text-zinc-500 dark:text-[#B4B7BE]">{hint}</span> : null}
    </label>
  );
}

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function emptyDraft(): ShelfDraft {
  return {
    shelfCode: 'collection-',
    kind: 'collection',
    title: '',
    description: '',
    artworkUrl: '',
    sortOrder: 0,
    visibility: 'public',
    allowedRoleCodes: [],
    members: [],
  };
}

function draftFromRecord(record: ExpertFeaturedShelfRecord): ShelfDraft {
  return {
    shelfCode: record.shelfCode,
    kind: record.kind,
    title: record.title,
    description: record.description ?? '',
    artworkUrl: record.artworkUrl ?? '',
    sortOrder: record.sortOrder,
    visibility: (VISIBILITY_OPTIONS as readonly string[]).includes(record.visibility)
      ? (record.visibility as Visibility)
      : 'public',
    allowedRoleCodes: [...record.allowedRoleCodes],
    members: [...record.items]
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .map((item) => ({
        itemKey: item.itemKey,
        displayName: item.displayName ?? '',
        displayDescription: item.displayDescription ?? '',
        installWithCollection: item.installWithCollection,
      })),
  };
}

function validateDraft(draft: ShelfDraft, copy: ExpertFeaturedCopy): string | null {
  if (!trim(draft.shelfCode) || !trim(draft.title)) {
    return copy.drawer.copyRequired;
  }
  if (!trim(draft.shelfCode).startsWith('collection-')) {
    return copy.drawer.codePrefix;
  }
  if (draft.members.length === 0) {
    return copy.drawer.memberRequired;
  }
  if (draft.kind === 'item' && draft.members.length !== 1) {
    return copy.drawer.itemMemberRequired;
  }
  if (new Set(draft.members.map((member) => member.itemKey)).size !== draft.members.length) {
    return copy.drawer.duplicateMember;
  }
  return null;
}

/**
 * Admin curation surface for the expert catalog's featured shelves
 * (`/backend/v3/api/featured_shelves?scope=expert`).
 *
 * A shelf is either a single placement (exactly one expert) or a collection of
 * ordered experts. The whole shelf is saved in one PUT, so reordering, copy
 * overrides and member removal are one idempotent request. Member candidates
 * come from the expert catalog (`expertAgentId`); the block never constructs
 * transport itself — the host binds the backend client through
 * `configureAgentsAdminRuntime`.
 */
export function ExpertsFeaturedPage({
  createRequest = 0,
  onCreateRequestHandled,
}: {
  /**
   * Incrementing counter; every change opens the create drawer once.
   *
   * The trigger belongs to the management page's tab strip, so the request is
   * a value the owner controls rather than a callback this page calls outwards.
   */
  createRequest?: number;
  /** Acknowledges a handled request so the owner can reset its counter. */
  onCreateRequestHandled?: () => void;
} = {}) {
  const copy = useExpertFeaturedCopy();
  const [shelves, setShelves] = useState<ExpertFeaturedShelfRecord[]>([]);
  const [candidates, setCandidates] = useState<ExpertRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ record: ExpertFeaturedShelfRecord | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpertFeaturedShelfRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [shelfItems, expertItems] = await Promise.all([
        listExpertFeaturedShelves(),
        listExpertFeaturedCandidates(),
      ]);
      setShelves(shelfItems);
      setCandidates(expertItems);
    } catch (cause) {
      setError(copy.errors.loadFailed(errorMessage(cause)));
    } finally {
      setLoading(false);
    }
  }, [copy]);

  useEffect(() => {
    void load();
  }, [load]);

  // An owner-held request opens the create drawer, then the owner resets its
  // counter so the same token never reopens a drawer the operator closed.
  useEffect(() => {
    if (createRequest <= 0) return;
    setError(null);
    setNotice(null);
    setEditor({ record: null });
    onCreateRequestHandled?.();
  }, [createRequest, onCreateRequestHandled]);

  const expertNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const expert of candidates) {
      map.set(expert.agentId, expert.name);
    }
    return map;
  }, [candidates]);

  const removeShelf = useCallback(async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError(null);
    try {
      await deleteExpertFeaturedShelf(deleteTarget.shelfCode);
      setNotice(copy.notices.deleted);
      setDeleteTarget(null);
      await load();
    } catch (cause) {
      setError(copy.errors.requestFailed(errorMessage(cause)));
    } finally {
      setBusy(false);
    }
  }, [copy, deleteTarget, load]);

  return (
    <section className="embedded-fill-page">
      {error ? (
        <div role="alert" className="admin-alert admin-alert--error">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div role="status" className="admin-alert admin-alert--success">
          {notice}
        </div>
      ) : null}

      <div className="data-surface">
        {/* No header band of its own: the tab strip above already names the
            view and carries the one create action, so the shelves start at the
            table instead of under a second title row. */}
        <div className="table-frame">
          {loading ? (
            <p className="admin-list-state">{copy.table.loading}</p>
          ) : shelves.length === 0 ? (
            <div className="admin-list-state">
              <p>{copy.table.empty}</p>
              <p className="text-xs text-zinc-500 dark:text-[#B4B7BE]">{copy.table.emptyHint}</p>
              {/* The tab strip owns the create action, but the empty state keeps
                  its own trigger so the action stays reachable from the spot
                  that explains there is nothing to curate yet. */}
              <button
                type="button"
                className="admin-button admin-button--primary"
                onClick={() => setEditor({ record: null })}
              >
                {copy.actions.newShelf}
              </button>
            </div>
          ) : (
            <table className="admin-list-table">
              <thead>
                <tr>
                  <th>{copy.table.shelf}</th>
                  <th>{copy.table.kind}</th>
                  <th>{copy.table.members}</th>
                  <th>{copy.table.visibility}</th>
                  <th>{copy.table.order}</th>
                  <th>{copy.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {shelves.map((shelf) => (
                  <tr key={shelf.shelfCode}>
                    <td>
                      <div className="font-medium text-slate-900 dark:text-zinc-100">
                        {shelf.title}
                      </div>
                      <div className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                        {shelf.shelfCode}
                      </div>
                    </td>
                    <td className="text-slate-700 dark:text-zinc-300">
                      {expertFeaturedKindLabel(copy, shelf.kind)}
                    </td>
                    <td className="text-slate-700 dark:text-zinc-300">
                      <span title={shelf.items.map((item) => expertNameById.get(item.itemKey) ?? item.itemKey).join(', ')}>
                        {copy.table.memberCount(shelf.items.length)}
                      </span>
                    </td>
                    <td className="text-slate-700 dark:text-zinc-300">
                      {expertFeaturedVisibilityLabel(copy, shelf.visibility)}
                    </td>
                    <td className="text-slate-700 dark:text-zinc-300">{shelf.sortOrder}</td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="admin-button admin-button--secondary"
                          onClick={() => setEditor({ record: shelf })}
                        >
                          {copy.table.edit}
                        </button>
                        <button
                          type="button"
                          className="admin-button admin-button--danger"
                          onClick={() => setDeleteTarget(shelf)}
                        >
                          {copy.table.delete}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {editor ? (
        <ExpertFeaturedShelfDrawer
          record={editor.record}
          candidates={candidates}
          copy={copy}
          onClose={() => setEditor(null)}
          onSubmit={async (shelfCode, body) => {
            await upsertExpertFeaturedShelf(shelfCode, body);
            setEditor(null);
            setNotice(editor.record ? copy.notices.updated : copy.notices.created);
            await load();
          }}
        />
      ) : null}

      <ConfirmModal
        open={deleteTarget !== null}
        title={copy.confirm.deleteTitle}
        description={
          deleteTarget ? copy.confirm.deleteDescription(deleteTarget.title) : ''
        }
        confirmLabel={copy.confirm.confirm}
        cancelLabel={copy.confirm.cancel}
        busy={busy}
        onConfirm={() => void removeShelf()}
        onCancel={() => {
          if (!busy) setDeleteTarget(null);
        }}
      />
    </section>
  );
}

type DrawerProps = {
  record: ExpertFeaturedShelfRecord | null;
  candidates: ExpertRecord[];
  copy: ExpertFeaturedCopy;
  onClose: () => void;
  onSubmit: (shelfCode: string, body: ShelfWriteBody) => Promise<void>;
};

function ExpertFeaturedShelfDrawer({ record, candidates, copy, onClose, onSubmit }: DrawerProps) {
  const [draft, setDraft] = useState<ShelfDraft>(() =>
    record ? draftFromRecord(record) : emptyDraft(),
  );
  const [codeTouched, setCodeTouched] = useState(record !== null);
  const [keyword, setKeyword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selected = useMemo(
    () => new Set(draft.members.map((member) => member.itemKey)),
    [draft.members],
  );
  const nameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const expert of candidates) {
      map.set(expert.agentId, expert.name);
    }
    return map;
  }, [candidates]);

  const visibleCandidates = useMemo(() => {
    const query = keyword.trim().toLowerCase();
    return candidates.filter((expert) => {
      if (!query) return true;
      return [expert.name, expert.slug, expert.divisionCode].some((value) =>
        value.toLowerCase().includes(query),
      );
    });
  }, [candidates, keyword]);

  function updateTitle(value: string) {
    setDraft((current) => {
      const next = { ...current, title: value };
      if (!codeTouched) {
        const slug = slugify(value);
        next.shelfCode = slug ? `collection-${slug}` : 'collection-';
      }
      return next;
    });
  }

  function setKind(kind: 'item' | 'collection') {
    setDraft((current) => ({
      ...current,
      kind,
      members: kind === 'item' ? current.members.slice(0, 1) : current.members,
    }));
  }

  function addMember(expert: ExpertRecord) {
    setDraft((current) => {
      if (current.members.some((member) => member.itemKey === expert.agentId)) {
        return current;
      }
      const member: MemberDraft = {
        itemKey: expert.agentId,
        displayName: '',
        displayDescription: '',
        installWithCollection: true,
      };
      return {
        ...current,
        members: current.kind === 'item' ? [member] : [...current.members, member],
      };
    });
  }

  function updateMember(index: number, patch: Partial<MemberDraft>) {
    setDraft((current) => ({
      ...current,
      members: current.members.map((member, memberIndex) =>
        memberIndex === index ? { ...member, ...patch } : member,
      ),
    }));
  }

  function moveMember(index: number, direction: -1 | 1) {
    setDraft((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.members.length) return current;
      const members = [...current.members];
      const [moved] = members.splice(index, 1);
      members.splice(target, 0, moved);
      return { ...current, members };
    });
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const validation = validateDraft(draft, copy);
    if (validation) {
      setFormError(validation);
      return;
    }
    setFormError(null);
    setSubmitting(true);
    const body: ShelfWriteBody = {
      kind: draft.kind,
      title: trim(draft.title),
      description: draft.description.trim() ? draft.description.trim() : null,
      titleLocales: {},
      descriptionLocales: {},
      artworkUrl: draft.artworkUrl.trim() ? draft.artworkUrl.trim() : null,
      sortOrder: draft.sortOrder,
      visibility: draft.visibility,
      allowedRoleCodes: draft.allowedRoleCodes,
      members: draft.members.map((member, index) => ({
        itemKey: member.itemKey,
        sortOrder: index * 10,
        installWithCollection: member.installWithCollection,
        displayName: member.displayName.trim() ? member.displayName.trim() : null,
        displayDescription: member.displayDescription.trim()
          ? member.displayDescription.trim()
          : null,
      })),
    };
    void onSubmit(trim(draft.shelfCode), body)
      .catch((cause: unknown) => {
        setFormError(copy.errors.requestFailed(errorMessage(cause)));
      })
      .finally(() => {
        setSubmitting(false);
      });
  };

  return (
    <SurfaceDrawer
      open
      size="lg"
      title={record ? copy.drawer.editTitle(record.title) : copy.drawer.createTitle}
      description={record ? record.shelfCode : copy.drawer.codeHint}
      onClose={() => {
        if (!submitting) onClose();
      }}
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            className={SECONDARY_BUTTON_CLASS}
            onClick={onClose}
            disabled={submitting}
          >
            {copy.drawer.cancel}
          </button>
          <button type="submit" form="expert-featured-shelf-form" className={PRIMARY_BUTTON_CLASS} disabled={submitting}>
            {submitting ? copy.drawer.saving : copy.drawer.submit}
          </button>
        </div>
      }
    >
      <form id="expert-featured-shelf-form" onSubmit={submit} className="grid gap-4">
        {formError ? (
          <p role="alert" className="text-sm text-red-400">
            {formError}
          </p>
        ) : null}

        <Field label={copy.drawer.code} hint={copy.drawer.codeHint}>
          <input
            className={INPUT_CLASS}
            value={draft.shelfCode}
            onChange={(event) => {
              setCodeTouched(true);
              setDraft((current) => ({ ...current, shelfCode: event.target.value }));
            }}
            disabled={record !== null || submitting}
            required
          />
        </Field>

        <Field label={copy.drawer.kind} hint={copy.drawer.kindHint}>
          <div className="admin-segmented" role="group" aria-label={copy.drawer.kind}>
            {(['item', 'collection'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                className="admin-segmented__item"
                aria-pressed={draft.kind === kind}
                disabled={submitting}
                onClick={() => setKind(kind)}
              >
                {expertFeaturedKindLabel(copy, kind)}
              </button>
            ))}
          </div>
        </Field>

        <Field label={copy.drawer.title}>
          <input
            className={INPUT_CLASS}
            value={draft.title}
            onChange={(event) => updateTitle(event.target.value)}
            required
          />
        </Field>

        <Field label={copy.drawer.description} layout="stacked">
          <textarea
            className={`${INPUT_CLASS} min-h-20`}
            rows={3}
            value={draft.description}
            onChange={(event) =>
              setDraft((current) => ({ ...current, description: event.target.value }))
            }
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label={copy.drawer.artwork} hint={copy.drawer.artworkHint}>
            <input
              className={INPUT_CLASS}
              value={draft.artworkUrl}
              onChange={(event) =>
                setDraft((current) => ({ ...current, artworkUrl: event.target.value }))
              }
            />
          </Field>
          <Field label={copy.drawer.sortOrder}>
            <input
              type="number"
              min={0}
              max={9999}
              className={INPUT_CLASS}
              value={draft.sortOrder}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  sortOrder: Number(event.target.value) || 0,
                }))
              }
            />
          </Field>
          <Field label={copy.drawer.visibility}>
            <select
              className={INPUT_CLASS}
              value={draft.visibility}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  visibility: event.target.value as Visibility,
                }))
              }
            >
              {VISIBILITY_OPTIONS.map((visibility) => (
                <option key={visibility} value={visibility}>
                  {expertFeaturedVisibilityLabel(copy, visibility)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-1.5">
          <span className={LABEL_TEXT_CLASS}>{copy.drawer.roles}</span>
          <RoleMultiSelect
            value={draft.allowedRoleCodes}
            onChange={(allowedRoleCodes) =>
              setDraft((current) => ({ ...current, allowedRoleCodes }))
            }
            disabled={submitting}
          />
        </div>

        <div className="grid gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className={LABEL_TEXT_CLASS}>{copy.drawer.members}</span>
            <span className="text-xs text-zinc-500 dark:text-[#B4B7BE]">
              {draft.kind === 'item' ? copy.drawer.itemMemberHint : copy.drawer.membersHint}
            </span>
          </div>
          {draft.members.length === 0 ? (
            <p className="rounded-md border border-dashed border-zinc-700 px-3 py-4 text-sm text-zinc-500 dark:text-[#B4B7BE]">
              {copy.drawer.noMembers}
            </p>
          ) : (
            <ol className="grid gap-3">
              {draft.members.map((member, index) => (
                <li
                  key={member.itemKey}
                  className="grid gap-2 rounded-md border border-zinc-700 bg-zinc-800/40 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {nameById.get(member.itemKey) ?? member.itemKey}
                      </p>
                      <p className="truncate font-mono text-xs text-zinc-500 dark:text-[#B4B7BE]">{member.itemKey}</p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        className={SECONDARY_BUTTON_CLASS}
                        onClick={() => moveMember(index, -1)}
                        disabled={index === 0 || submitting}
                        aria-label={copy.drawer.moveUp}
                        title={copy.drawer.moveUp}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className={SECONDARY_BUTTON_CLASS}
                        onClick={() => moveMember(index, 1)}
                        disabled={index === draft.members.length - 1 || submitting}
                        aria-label={copy.drawer.moveDown}
                        title={copy.drawer.moveDown}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className={DANGER_BUTTON_CLASS}
                        onClick={() =>
                          setDraft((current) => ({
                            ...current,
                            members: current.members.filter(
                              (candidate) => candidate.itemKey !== member.itemKey,
                            ),
                          }))
                        }
                        disabled={submitting}
                      >
                        {copy.drawer.remove}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    <input
                      className={INPUT_CLASS}
                      placeholder={copy.drawer.displayName}
                      value={member.displayName}
                      onChange={(event) => updateMember(index, { displayName: event.target.value })}
                      disabled={submitting}
                    />
                    <input
                      className={INPUT_CLASS}
                      placeholder={copy.drawer.displayDescription}
                      value={member.displayDescription}
                      onChange={(event) =>
                        updateMember(index, { displayDescription: event.target.value })
                      }
                      disabled={submitting}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-zinc-400 dark:text-[#8A8E96]">
                    <input
                      type="checkbox"
                      checked={member.installWithCollection}
                      onChange={(event) =>
                        updateMember(index, {
                          installWithCollection: event.target.checked,
                        })
                      }
                      disabled={submitting}
                    />
                    {copy.drawer.installWithCollection}
                  </label>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="grid gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className={LABEL_TEXT_CLASS}>{copy.drawer.candidates}</span>
            <input
              className={`${INPUT_CLASS} max-w-xs`}
              placeholder={copy.drawer.candidateSearchPlaceholder}
              aria-label={copy.drawer.candidateSearch}
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
          <div className="max-h-72 overflow-y-auto rounded-md border border-zinc-800">
            {visibleCandidates.length === 0 ? (
              <p className="px-3 py-4 text-sm text-zinc-500 dark:text-[#B4B7BE]">{copy.drawer.noCandidates}</p>
            ) : (
              <ul className="divide-y divide-zinc-800">
                {visibleCandidates.map((expert) => {
                  const active = selected.has(expert.agentId);
                  return (
                    <li key={expert.agentId} className="flex items-center justify-between gap-3 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm text-zinc-200">{expert.name}</p>
                        <p className="truncate font-mono text-xs text-zinc-500 dark:text-[#B4B7BE]">
                          {expert.agentId}
                        </p>
                      </div>
                      <button
                        type="button"
                        className={SECONDARY_BUTTON_CLASS}
                        disabled={active || submitting}
                        onClick={() => addMember(expert)}
                      >
                        {active ? '✓' : copy.drawer.add}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </form>
    </SurfaceDrawer>
  );
}
