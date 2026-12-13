import { useCallback, useEffect, useId, useMemo, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';

import { isBlank, trim } from '@sdkwork/utils';
import { createAgentCatalogImageUploadImageService } from '@sdkwork/agents-pc-core/sdk/driveUploadService';
import {
  DriveUploadImage,
  DriveUploadImageList,
  useDriveUploadImageController,
  useDriveUploadImageSnapshot,
} from 'sdkwork-drive-pc-upload-image';
import {
  DEFAULT_LOCAL_AGENT_ENGINE_ID,
  buildConversationRuntime,
  buildLocalArchiveDistribution,
  buildLocalExecutionRuntime,
  isAgentArchiveDistribution,
  isAgentKind,
  type AgentArchiveDistribution,
  type AgentKind,
} from '@sdkwork/agents-pc-core/domain/agentRuntimeCatalog';
import type {
  AgentCategoryRecord,
  AgentRecord,
} from '@sdkwork/agents-pc-core/sdk/agentsBackendSdkClient';
import {
  AGENT_CATEGORY_TAXONOMY,
  AgentCreationFlow,
} from '@sdkwork/agents-pc-agent-authoring/creation';

import { agentStatusLabel, agentVisibilityLabel } from './agentAdminLabels.ts';
import {
  managedAgentCategoryTaxonomy,
  managedAgentCreationServices,
} from './agentManagedCreation.ts';
import {
  listAgentCategories,
  restoreManagedAgent,
  setManagedAgentsStatus,
  updateManagedAgent,
  updateManagedAgentStatus,
} from './agentsAdminService.ts';
import { useAgentAdminCopy } from './agentAdminCopy.ts';
import { AdminListPagination } from './components/AdminListPagination.tsx';
import { AgentCategorySelect } from './components/AgentCategorySelect.tsx';
import { AgentPackageField } from './components/AgentPackageField.tsx';
import { RowActionsMenu } from './components/RowActionsMenu.tsx';
import { SurfaceDrawer } from './components/SurfaceOverlay.tsx';
import { ExpertsFeaturedPage } from './expertFeaturedPage.tsx';
import { useExpertFeaturedCopy } from './expertFeaturedCopy.ts';
import { ExpertTeamsPanel } from './expertTeamsPanel.tsx';
import { useManagedAgentList } from './useManagedAgentList.ts';

const STATUS_OPTIONS = ['draft', 'active', 'disabled', 'archived'] as const;

const INPUT_CLASS =
  'w-full rounded-md border border-zinc-700 bg-zinc-800/60 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-60 dark:placeholder:text-[#B4B7BE]';
const LABEL_TEXT_CLASS = 'text-xs font-medium text-zinc-400 dark:text-[#8A8E96]';
const SECONDARY_BUTTON_CLASS =
  'rounded-md border border-zinc-700 bg-zinc-800/60 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700/60 disabled:opacity-60';
const PRIMARY_BUTTON_CLASS =
  'rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60';

function Field({
  label,
  children,
  layout = 'inline',
}: {
  label: string;
  children: ReactNode;
  /**
   * `inline` puts the label in a fixed leading column beside the control so a
   * stack of fields reads as one aligned form. `stacked` keeps the label above
   * the control for a field that needs the whole drawer width.
   */
  layout?: 'inline' | 'stacked';
}) {
  return (
    <label className={layout === 'stacked' ? 'admin-field--stacked' : 'admin-field--inline'}>
      <span className={LABEL_TEXT_CLASS}>{label}</span>
      {children}
    </label>
  );
}

/** Maximum number of catalog screenshots one agent can carry. */
const MAX_CATALOG_SCREENSHOTS = 8;

function isDirectImageReference(uri: string | undefined): uri is string {
  if (!uri) {
    return false;
  }
  return uri.startsWith('http://') || uri.startsWith('https://') || uri.startsWith('/');
}

/** Upload service contract owned by the Drive upload-image component family. */
type AgentCatalogImageService = ReturnType<typeof createAgentCatalogImageUploadImageService>;

/** Persist-safe catalog image reference accepted by the upload components. */
type AgentCatalogImageValue = {
  uri: string;
  source: 'drive' | 'external';
  metadata: Record<string, unknown>;
};

function toUploadValue(uri: string): AgentCatalogImageValue | null {
  const trimmed = uri.trim();
  if (!trimmed) {
    return null;
  }
  return {
    uri: trimmed,
    source: trimmed.startsWith('drive://') ? 'drive' : 'external',
    metadata: {},
  };
}

function toUploadValues(uris: readonly string[]): AgentCatalogImageValue[] {
  return uris
    .map(toUploadValue)
    .filter((value): value is AgentCatalogImageValue => value !== null);
}

/**
 * Catalog thumbnail of one managed agent.
 *
 * Direct `http(s)`/root-relative references render immediately; a canonical
 * `drive://` reference is resolved through the injected upload service so the
 * list never renders a broken image for a Drive-backed cover.
 */
function AgentThumbnail({
  imageUri,
  name,
  service,
}: {
  imageUri?: string;
  name: string;
  service: AgentCatalogImageService;
}) {
  const [preview, setPreview] = useState<string | null>(() =>
    isDirectImageReference(imageUri) ? imageUri : null,
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (!imageUri) {
      setPreview(null);
      return;
    }
    if (isDirectImageReference(imageUri)) {
      setPreview(imageUri);
      return;
    }
    let active = true;
    service
      .resolvePreview({ uri: imageUri })
      .then((url) => {
        if (active) setPreview(url);
      })
      .catch(() => {
        if (active) {
          setPreview(null);
          setFailed(true);
        }
      });
    return () => {
      active = false;
    };
  }, [imageUri, service]);

  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <span
      className="group relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-zinc-800 text-xs font-semibold text-zinc-300 ring-1 ring-transparent transition-shadow hover:ring-blue-400/60"
      title={name}
    >
      {preview && !failed ? (
        <img
          alt={name}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-110"
          src={preview}
        />
      ) : (
        initial
      )}
    </span>
  );
}

type AgentStatusOption = (typeof STATUS_OPTIONS)[number];
type StatusTransitionAction = 'activate' | 'archive' | 'disable' | 'restore';

type StatusTransition = {
  /**
   * Stable transition identifier: the React list key and the
   * `copy.transitions` lookup key. The rendered label is localized.
   */
  label: StatusTransitionAction;
  /** Restores a soft-deleted agent instead of transitioning a live one. */
  restore?: boolean;
  targetStatus: AgentStatusOption;
};

const STATUS_TRANSITIONS: Record<string, readonly StatusTransition[]> = {
  draft: [
    { label: 'activate', targetStatus: 'active' },
    { label: 'archive', targetStatus: 'archived' },
  ],
  active: [
    { label: 'disable', targetStatus: 'disabled' },
    { label: 'archive', targetStatus: 'archived' },
  ],
  disabled: [
    { label: 'activate', targetStatus: 'active' },
    { label: 'archive', targetStatus: 'archived' },
  ],
  archived: [{ label: 'activate', targetStatus: 'active' }],
  deleted: [{ label: 'restore', restore: true, targetStatus: 'active' }],
};

/**
 * The lifecycle command that keeps a permanent button in the row.
 *
 * Enable, disable and restore are the switch an operator flips while scanning
 * the catalog, so exactly one of them stays inline. Archiving is a different
 * decision with a different outcome, so it moves into the row's overflow menu
 * beside the visibility editor instead of competing for the same weight.
 */
function primaryStatusTransition(status: string): StatusTransition | undefined {
  return (STATUS_TRANSITIONS[status] ?? []).find((transition) => transition.label !== 'archive');
}

/** Lifecycle commands that are not the row's inline enable/disable switch. */
function overflowStatusTransitions(status: string): readonly StatusTransition[] {
  const primary = primaryStatusTransition(status);
  return (STATUS_TRANSITIONS[status] ?? []).filter((transition) => transition !== primary);
}

/**
 * Top-level view of the Agent administration page.
 *
 * `expert` is the managed-expert catalog (the tab labelled 专家); `teams` is
 * the seeded expert-team catalog (专家团), the same two surfaces the app's
 * expert market offers; `featured` is the curated-shelf management for the
 * expert catalog.
 */
export type AdminTab = 'expert' | 'teams' | 'featured';

/**
 * Active category options for the filter select.
 *
 * A category can be archived after it was selected; retaining the selected
 * value as an option keeps the select from rendering blank while the agent
 * list stays filtered by that code.
 */
function activeCategoryOptions(
  categories: readonly AgentCategoryRecord[],
  selected: string,
): { value: string; label: string }[] {
  const options = categories
    .filter((category) => category.lifecycleStatus === 'active')
    .slice()
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((category) => ({ value: category.categoryCode, label: category.name }));
  if (selected.length > 0 && !options.some((option) => option.value === selected)) {
    const retained = categories.find((category) => category.categoryCode === selected);
    options.push({ value: selected, label: retained?.name ?? selected });
  }
  return options;
}

export interface AgentsAdminPageProps {
  /**
   * IAM role codes of the signed-in operator, supplied by the composing host.
   *
   * The page offers the catalog's role-scope switch with them: `All data`
   * lists the whole tenant catalog, `My roles` keeps the agents this operator
   * can reach. Without role codes the switch stays on `All data`, because a
   * scope the host cannot name would silently empty the table.
   */
  roleCodes?: readonly string[];
  /**
   * Opens the independent Agent visibility surface for one agent.
   *
   * The block is router-agnostic: the host owns where visibility is mounted
   * and passes the action. Omitting it hides the per-row governance control
   * instead of rendering a button that cannot go anywhere.
   */
  onOpenVisibility?(record: AgentRecord): void;
  /**
   * Host-provided curated-placement actions for one agent row.
   *
   * "Set featured" and "add to collection" are console-level placements owned
   * by the composing host, so the catalog renders the slot it fills instead of
   * reaching into another package's transport.
   */
  agentActions?(record: AgentRecord): ReactNode;
  /**
   * Section the page opens on.
   *
   * The expert catalog is what an operator manages day to day, so it is the
   * default; a host that wants the curation tab first (a governance console, a
   * deep link into shelves) passes `'featured'`.
   */
  defaultTab?: AdminTab;
}

/**
 * Cloud Router admin-console surface for managed agents, owned by
 * sdkwork-agents and consumed cross-repo through the backend-api surface
 * (`/backend/v3/api/ai/agents`).
 *
 * Creation is *not* implemented here. The page mounts the shared authoring flow
 * (`@sdkwork/agents-pc-agent-authoring/creation`) that the user console also
 * mounts, with the management API behind it (see `agentManagedCreation.ts`), so
 * the two surfaces cannot drift into two creation forms. What stays admin-only
 * is governance: visible scope and visible roles live on the separate Agent
 * visibility page, and the edit drawer below never carries them.
 *
 * The host must bind `configureAgentsAdminRuntime({ getBackendSdkClient })`
 * before this page renders; the block never constructs transport itself.
 */
export function AgentsAdminPage({
  roleCodes = [],
  onOpenVisibility,
  agentActions,
  defaultTab = 'expert',
}: AgentsAdminPageProps = {}) {
  const copy = useAgentAdminCopy();
  const [categories, setCategories] = useState<AgentCategoryRecord[]>([]);
  /** Failure of a write action; the list's own error is rendered from `list`. */
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AgentRecord | null>(null);
  const [categoriesRevision, setCategoriesRevision] = useState(0);
  const [keyword, setKeyword] = useState('');
  const [categoryCode, setCategoryCode] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>(defaultTab);
  /**
   * Bumped by the toolbar's "new expert team" action.
   *
   * The teams panel owns its own drawer and transport, so creating one is a
   * signal rather than a second implementation: the page only transports the
   * operator's click into the panel that already knows how to create.
   */
  const [teamsCreateNonce, setTeamsCreateNonce] = useState(0);
  /**
   * Bumped by the tab strip's "new featured shelf" action.
   *
   * The curation panel owns its own drawer and transport, so creating one is a
   * signal rather than a second implementation: the page only transports the
   * operator's click into the panel that already knows how to create.
   */
  const [featuredCreateRequest, setFeaturedCreateRequest] = useState(0);
  const featuredCopy = useExpertFeaturedCopy();

  // The management catalog is not scoped by the operator's own roles: an
  // administrator curates every agent, and which roles an agent is restricted
  // to is a property of the row, not a view of it.
  const list = useManagedAgentList({
    keyword,
    categoryCode,
    status: statusFilter,
  });
  const error = actionError ?? list.error;

  /** Transport of the shared creation flow, bound once per mounted page. */
  const creationServices = useMemo(() => managedAgentCreationServices(), []);
  /** Upload service behind the catalog cover and screenshot fields. */
  const catalogImageService = useMemo(
    () => createAgentCatalogImageUploadImageService(),
    [],
  );
  /** Category tree the shared creation dialog renders. */
  const creationCategories = useMemo(
    () => managedAgentCategoryTaxonomy(categories, AGENT_CATEGORY_TAXONOMY),
    [categories],
  );

  const reloadCategories = useCallback(() => {
    setCategoriesRevision((revision) => revision + 1);
  }, []);

  useEffect(() => {
    let active = true;
    listAgentCategories({ pageSize: 200 })
      .then((page) => {
        if (active) setCategories(page.items);
      })
      .catch(() => {
        // Category lookup is a presentation enhancement for the agent list;
        // the page still works when the catalog is unavailable.
      });
    return () => {
      active = false;
    };
  }, [categoriesRevision]);

  const categoryNameByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const category of categories) {
      map.set(category.categoryCode, category.name);
    }
    return map;
  }, [categories]);

  const runAction = useCallback(
    async (action: () => Promise<unknown>, successNotice: string): Promise<boolean> => {
      setActionError(null);
      setNotice(null);
      try {
        await action();
        setNotice(successNotice);
        list.reload();
        reloadCategories();
        return true;
      } catch (cause: unknown) {
        setActionError(cause instanceof Error ? cause.message : String(cause));
        return false;
      }
    },
    [list, reloadCategories],
  );

  /** Tenant-wide bulk enable/disable in one backend command; the category
   * filter narrows the flip when one is selected. */
  const confirmBulkStatus = useCallback(
    async (targetStatus: 'active' | 'disabled') => {
      const scopeLabel =
        categoryCode.length > 0
          ? copy.bulk.scopeCategory(categoryCode)
          : copy.bulk.scopeAll;
      const description =
        targetStatus === 'active'
          ? copy.bulk.enableAllDescription(scopeLabel)
          : copy.bulk.disableAllDescription(scopeLabel);
      if (!window.confirm(description)) {
        return;
      }
      setBulkSaving(true);
      setActionError(null);
      setNotice(null);
      try {
        const result = await setManagedAgentsStatus({
          targetStatus,
          ...(categoryCode.length > 0 ? { categoryCode } : {}),
        });
        const targetLabel = agentStatusLabel(copy, targetStatus);
        setNotice(
          result.failed > 0
            ? copy.bulk.partial(result.succeeded, result.failed)
            : copy.bulk.done(result.succeeded, targetLabel),
        );
        list.setPage(1);
        list.reload();
      } catch (cause: unknown) {
        setActionError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        setBulkSaving(false);
      }
    },
    [categoryCode, copy, list],
  );

  /**
   * Tab strip keyboard pattern (WAI-ARIA tabs, automatic activation): the
   * arrow keys move both focus and selection, Home/End jump to the ends, and
   * the roving tabindex on the tabs keeps the strip to a single tab stop.
   * Every tabbed admin page (experts, skills, plugins, MCP) ships the same
   * strip, so the key map is identical on all four.
   */
  const handleTabListKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) {
      return;
    }
    const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'));
    const current = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
    if (current < 0 || tabs.length === 0) {
      return;
    }
    let next = current;
    if (event.key === 'ArrowRight') {
      next = (current + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      next = (current - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      next = 0;
    } else {
      next = tabs.length - 1;
    }
    event.preventDefault();
    tabs[next]?.focus();
    tabs[next]?.click();
  };

  return (
    <section className="embedded-fill-page">
      {/* One control row: the view switch on the left, the active view's
          primary action on the right. The page title and its description were
          dropped — the selected tab already names the view, and the host
          breadcrumb repeats the route. Each view publishes its one create
          action here, so no panel renders a second header row above its
          table. */}
      <div className="admin-page-tabs">
        <nav
          className="admin-page-tabs__list"
          role="tablist"
          aria-label={copy.tabs.label}
          onKeyDown={handleTabListKeyDown}
        >
          {(
            [
              { id: 'expert', label: copy.tabs.catalog },
              { id: 'teams', label: copy.tabs.teams },
              { id: 'featured', label: copy.tabs.featured },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              id={`agents-admin-tab-${tab.id}`}
              type="button"
              role="tab"
              className="admin-page-tabs__tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`agents-admin-tabpanel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="admin-page-tabs__actions">
          {activeTab === 'expert' ? (
            <>
              <button
                type="button"
                className="admin-button admin-button--secondary"
                disabled={bulkSaving}
                onClick={() => {
                  void confirmBulkStatus('active');
                }}
              >
                {copy.bulk.enableAll}
              </button>
              <button
                type="button"
                className="admin-button admin-button--secondary"
                disabled={bulkSaving}
                onClick={() => {
                  void confirmBulkStatus('disabled');
                }}
              >
                {copy.bulk.disableAll}
              </button>
              <button
                type="button"
                className="admin-button admin-button--primary"
                onClick={() => setCreateOpen(true)}
              >
                {copy.actions.newAgent}
              </button>
            </>
          ) : activeTab === 'teams' ? (
            <button
              type="button"
              className="admin-button admin-button--primary"
              onClick={() => setTeamsCreateNonce((nonce) => nonce + 1)}
            >
              {copy.teams.actions.create}
            </button>
          ) : (
            <button
              type="button"
              className="admin-button admin-button--primary"
              onClick={() => setFeaturedCreateRequest((request) => request + 1)}
            >
              {featuredCopy.actions.newShelf}
            </button>
          )}
        </div>
      </div>

      <div
        className="admin-page-tabs__panel"
        role="tabpanel"
        id={`agents-admin-tabpanel-${activeTab}`}
        aria-labelledby={`agents-admin-tab-${activeTab}`}
      >
      {activeTab === 'expert' ? (
        <>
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
        {/* Catalog filters: keyword, category, and the operator's role scope.
            They narrow the list endpoint itself, so the totals and the visible
            rows agree, and the four AI-foundation catalogs read consistently.
            They live in the table card's header band, not above the card. */}
        <div className="admin-list-toolbar">
          <div className="admin-list-toolbar__filters">
            <label className="admin-field admin-field--search">
              <span className="admin-field__label">{copy.filters.keywordLabel}</span>
              <input
                className="admin-control"
                value={keyword}
                onChange={(event) => {
                  setKeyword(event.target.value);
                  list.setPage(1);
                }}
                placeholder={copy.filters.keywordPlaceholder}
              />
            </label>
            <label className="admin-field admin-field--compact">
              <span className="admin-field__label">{copy.filters.categoryLabel}</span>
              <select
                className="admin-control"
                value={categoryCode}
                onChange={(event) => {
                  setCategoryCode(event.target.value);
                  list.setPage(1);
                }}
              >
                <option value="">{copy.filters.allCategories}</option>
                {activeCategoryOptions(categories, categoryCode).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field admin-field--compact">
              <span className="admin-field__label">{copy.filters.lifecycleLabel}</span>
              <select
                className="admin-control"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  list.setPage(1);
                }}
              >
                <option value="">{copy.filters.allLifecycles}</option>
                {(['draft', 'active', 'disabled', 'archived'] as const).map((status) => (
                  <option key={status} value={status}>
                    {agentStatusLabel(copy, status)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="table-frame">
          {list.loading ? (
            <p className="admin-list-state">{copy.table.loading}</p>
          ) : list.records.length === 0 ? (
            <p className="admin-list-state">{copy.table.empty}</p>
          ) : (
            <table className="admin-list-table">
              <thead>
                <tr>
                  <th>{copy.table.agent}</th>
                  <th>{copy.table.code}</th>
                  <th>{copy.table.implementation}</th>
                  <th>{copy.table.category}</th>
                  <th>{copy.table.visibility}</th>
                  <th>{copy.table.status}</th>
                  <th>{copy.table.version}</th>
                  <th>{copy.table.updated}</th>
                  <th>{copy.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {list.records.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <AgentThumbnail
                          imageUri={
                            record.managementProfile?.coverImage
                            ?? record.managementProfile?.screenshots?.[0]
                          }
                          name={record.displayName}
                          service={catalogImageService}
                        />
                        <div>
                          <div className="font-medium text-slate-900 dark:text-zinc-100">{record.displayName}</div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                            <span>{record.agentId}</span>
                            {record.managementProfile?.screenshots?.length ? (
                              <span className="inline-flex rounded-full bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-600 dark:bg-white/5 dark:text-zinc-400">
                                {copy.table.screenshots(record.managementProfile.screenshots.length)}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="text-slate-700 dark:text-zinc-300">{record.code}</td>
                    <td className="text-slate-700 dark:text-zinc-300">{record.implementationType}</td>
                    <td className="text-slate-700 dark:text-zinc-300">
                      {(() => {
                        const categoryId = record.managementProfile?.categoryId;
                        if (!categoryId) {
                          return (
                            <span className="text-xs italic text-slate-400 dark:text-zinc-600">
                              {copy.table.uncategorized}
                            </span>
                          );
                        }
                        return (
                          <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-white/5 dark:text-zinc-400">
                            {categoryNameByCode.get(categoryId) ?? categoryId}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="text-slate-700 dark:text-zinc-300">
                      {agentVisibilityLabel(copy, record.visibility)}
                    </td>
                    <td className="text-slate-700 dark:text-zinc-300">
                      {agentStatusLabel(copy, record.status)}
                    </td>
                    <td className="text-slate-700 dark:text-zinc-300">{String(record.version)}</td>
                    <td className="text-xs text-slate-500 dark:text-zinc-400">{record.updatedAt}</td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="admin-button admin-button--secondary"
                          onClick={() => setEditTarget(record)}
                        >
                          {copy.table.edit}
                        </button>
                        {(() => {
                          const transition = primaryStatusTransition(record.status);
                          if (!transition) return null;
                          return (
                            <button
                              type="button"
                              className="admin-button admin-button--secondary"
                              onClick={() =>
                                void (transition.restore
                                  ? runAction(
                                      () => restoreManagedAgent(record.agentId, String(record.version)),
                                      copy.notices.restored(record.displayName),
                                    )
                                  : runAction(
                                      () =>
                                        updateManagedAgentStatus(
                                          record.agentId,
                                          transition.targetStatus,
                                          String(record.version),
                                        ),
                                      copy.notices.statusChanged(
                                        record.displayName,
                                        agentStatusLabel(copy, transition.targetStatus),
                                      ),
                                    ))
                              }
                            >
                              {copy.transitions[transition.label]}
                            </button>
                          );
                        })()}
                        <RowActionsMenu
                          items={[
                            ...(onOpenVisibility
                              ? [
                                  {
                                    key: 'visibility',
                                    label: copy.visibilityPage.edit,
                                    onSelect: () => onOpenVisibility(record),
                                  },
                                ]
                              : []),
                            ...overflowStatusTransitions(record.status).map((transition) => ({
                              key: `status-${transition.label}`,
                              label: copy.transitions[transition.label],
                              onSelect: () =>
                                void (transition.restore
                                  ? runAction(
                                      () => restoreManagedAgent(record.agentId, String(record.version)),
                                      copy.notices.restored(record.displayName),
                                    )
                                  : runAction(
                                      () =>
                                        updateManagedAgentStatus(
                                          record.agentId,
                                          transition.targetStatus,
                                          String(record.version),
                                        ),
                                      copy.notices.statusChanged(
                                        record.displayName,
                                        agentStatusLabel(copy, transition.targetStatus),
                                      ),
                                    )),
                            })),
                          ]}
                          label={copy.table.more}
                          testId="agent-catalog"
                        >
                          {agentActions?.(record)}
                        </RowActionsMenu>
                      </div>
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

      {/*
        Creation is the shared authoring flow. Mounting it here instead of a
        bespoke drawer is what keeps the two surfaces one implementation:
        basics, avatar, delivery shape and the local package step all come from
        `@sdkwork/agents-pc-agent-authoring/creation`, and only the transport
        differs.
      */}
      {createOpen ? (
        <AgentCreationFlow
          categories={creationCategories}
          onClose={() => {
            // The flow can create the record and still close without
            // completing (a local agent kept as a draft), so the list reloads on
            // both exits.
            setCreateOpen(false);
            list.reload();
          }}
          onCompleted={() => {
            setCreateOpen(false);
            setNotice(copy.notices.created);
            // New records sort by `updated_at DESC`, so the created draft is on
            // the first page; jumping there keeps it visible when the operator
            // was paging deeper into the catalog.
            list.setPage(1);
            list.reload();
          }}
          open
          services={creationServices}
          title={copy.create.title}
        />
      ) : null}
      {editTarget ? (
        <AgentEditDrawer
          categories={categories}
          record={editTarget}
          catalogImageService={catalogImageService}
          onClose={() => setEditTarget(null)}
          onSubmit={async (body) => {
            const succeeded = await runAction(
              () => updateManagedAgent(editTarget.agentId, body),
              copy.notices.updated(editTarget.displayName),
            );
            if (succeeded) {
              setEditTarget(null);
            }
          }}
        />
      ) : null}
        </>
      ) : activeTab === 'teams' ? (
        <ExpertTeamsPanel createSignal={teamsCreateNonce} />
      ) : (
        <ExpertsFeaturedPage
          createRequest={featuredCreateRequest}
          onCreateRequestHandled={() => setFeaturedCreateRequest(0)}
        />
      )}
      </div>
    </section>
  );
}

type AgentEditDrawerProps = {
  categories: AgentCategoryRecord[];
  record: AgentRecord;
  catalogImageService: AgentCatalogImageService;
  onClose: () => void;
  onSubmit: (body: Parameters<typeof updateManagedAgent>[1]) => Promise<unknown>;
};

/**
 * Content editor of one managed agent.
 *
 * It owns what creation no longer offers — category, tags, delivery shape,
 * package and the raw manifest — and deliberately not governance: visible scope
 * and visible roles belong to the Agent visibility page, so this drawer cannot
 * change who can reach the agent even by accident.
 */
function AgentEditDrawer(props: AgentEditDrawerProps) {
  const copy = useAgentAdminCopy();
  const { record } = props;
  const formId = useId();
  const initialManifest = (record.manifest ?? {}) as Record<string, unknown>;
  const initialKind: AgentKind = isAgentKind(initialManifest.agent_kind)
    ? initialManifest.agent_kind
    : 'conversation';
  const initialRuntime = initialManifest.runtime;
  const initialEngineId =
    initialRuntime && typeof initialRuntime === 'object'
      && typeof (initialRuntime as { engine?: unknown }).engine === 'string'
      ? (initialRuntime as { engine: string }).engine
      : DEFAULT_LOCAL_AGENT_ENGINE_ID;
  const initialDistribution = isAgentArchiveDistribution(initialManifest.distribution)
    ? (initialManifest.distribution as AgentArchiveDistribution)
    : initialKind === 'local-execution'
      ? buildLocalArchiveDistribution(initialEngineId)
      : null;
  const initialCategory =
    record.managementProfile?.categoryId
    ?? (typeof initialManifest.category_code === 'string' ? initialManifest.category_code : '');

  const [displayName, setDisplayName] = useState(record.displayName);
  const [description, setDescription] = useState(record.description ?? '');
  const [manifestText, setManifestText] = useState(
    JSON.stringify(record.manifest ?? {}, null, 2),
  );
  const [tags, setTags] = useState(record.tags.join(', '));
  const [coverImage, setCoverImage] = useState(record.managementProfile?.coverImage ?? '');
  const [screenshots, setScreenshots] = useState<string[]>(
    record.managementProfile?.screenshots ?? [],
  );
  const [categoryCode, setCategoryCode] = useState(initialCategory);
  const [agentKind, setAgentKind] = useState<AgentKind>(initialKind);
  const [engineId, setEngineId] = useState(initialEngineId);
  const [distribution, setDistribution] = useState<AgentArchiveDistribution | null>(
    initialDistribution,
  );
  const [submitting, setSubmitting] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  /**
   * Gallery controller owned by the drawer, so the submit button can observe
   * an in-flight upload. Saving while a screenshot is still uploading would
   * persist the previous gallery and orphan the freshly uploaded node.
   */
  const screenshotController = useDriveUploadImageController({
    service: props.catalogImageService,
    maxFiles: MAX_CATALOG_SCREENSHOTS,
    replaceOnMax: false,
    accept: ['image/*'],
    resolveAppResourceId: () => record.agentId,
    onUploaded: (values) => setScreenshots(values.map((value) => value.uri)),
  });
  const screenshotSnapshot = useDriveUploadImageSnapshot(screenshotController);
  const uploading = submitting || coverUploading || screenshotSnapshot.isUploading;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // A save that races an in-flight upload would persist the previous image
    // set while the fresh node stays orphaned in Drive.
    if (uploading) {
      return;
    }
    const manifestResult = parseJsonRecord(manifestText);
    if (!manifestResult.ok) {
      setFormError(copy.errors.manifest[manifestResult.error]);
      return;
    }
    setSubmitting(true);
    setFormError(null);

    const runtime =
      agentKind === 'local-execution'
        ? buildLocalExecutionRuntime(engineId)
        : buildConversationRuntime();
    const mergedManifest: Record<string, unknown> = {
      ...manifestResult.manifest,
      agent_kind: agentKind,
      runtime,
    };
    if (categoryCode) {
      mergedManifest.category_code = categoryCode;
    } else {
      delete mergedManifest.category_code;
    }
    if (agentKind === 'local-execution' && distribution) {
      mergedManifest.distribution = distribution;
    } else {
      delete mergedManifest.distribution;
    }

    // Sending a profile object without `categoryId` is what tells the backend
    // "the operator cleared the category". Keeping the stored profile (or
    // omitting the profile entirely) would read as "leave the category alone",
    // so a cleared selector would silently snap back to the previous value.
    // The same tri-state rule applies to the catalog cover and screenshot
    // list: dropping the key clears the stored value, keeping it changes it.
    const {
      categoryId: _storedCategory,
      coverImage: _storedCover,
      screenshots: _storedScreenshots,
      ...profileRest
    } = record.managementProfile ?? {};
    const trimmedCover = trim(coverImage);
    const managementProfile = {
      ...profileRest,
      ...(categoryCode ? { categoryId: categoryCode } : {}),
      ...(trimmedCover ? { coverImage: trimmedCover } : {}),
      ...(screenshots.length > 0 ? { screenshots } : {}),
    };
    const implementationKind = runtime.implementation_kind as
      | NonNullable<Parameters<typeof updateManagedAgent>[1]['implementationKind']>
      | undefined;
    const delivery = agentKind === 'local-execution'
      ? {
          implementationKind,
          implementationProviderId: runtime.provider_id,
        }
      : {};

    const action = props.onSubmit({
      displayName: trim(displayName),
      description: isBlank(description) ? null : description,
      manifest: mergedManifest,
      managementProfile,
      tags: parseTags(tags),
      ...delivery,
    });

    void action
      .catch((cause: unknown) => {
        setFormError(
          copy.errors.requestFailed(cause instanceof Error ? cause.message : String(cause)),
        );
      })
      .finally(() => {
        setSubmitting(false);
      });
  };

  return (
    <SurfaceDrawer
      open
      title={copy.edit.title(record.displayName)}
      description={copy.edit.meta(record.agentId, String(record.version))}
      onClose={() => {
        if (!uploading) props.onClose();
      }}
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            className={SECONDARY_BUTTON_CLASS}
            onClick={props.onClose}
            disabled={uploading}
          >
            {copy.edit.cancel}
          </button>
          <button
            type="submit"
            form={formId}
            className={PRIMARY_BUTTON_CLASS}
            disabled={uploading}
          >
            {copy.edit.submit}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={submit} className="grid gap-4">
        {formError ? (
          <p role="alert" className="text-sm text-red-400">
            {formError}
          </p>
        ) : null}
        <Field label={copy.edit.fields.displayName}>
          <input
            className={INPUT_CLASS}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
          />
        </Field>
        {/* A description runs to several lines, so it keeps the full width. */}
        <Field label={copy.edit.fields.description} layout="stacked">
          <textarea
            className={`${INPUT_CLASS} min-h-20`}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
          />
        </Field>
        <div className="grid gap-1.5">
          <span className={LABEL_TEXT_CLASS}>{copy.edit.fields.coverImage}</span>
          <div className="flex items-start gap-3">
            <DriveUploadImage
              accept={['image/*']}
              appResourceId={record.agentId}
              onChange={(value) => setCoverImage(value?.uri ?? '')}
              onUploadingChange={setCoverUploading}
              service={props.catalogImageService}
              shape="rounded"
              sizePx={72}
              value={toUploadValue(coverImage)}
              disabled={submitting}
            />
            <input
              className={`${INPUT_CLASS} flex-1`}
              value={coverImage}
              onChange={(event) => setCoverImage(event.target.value)}
              placeholder={copy.edit.coverPlaceholder}
            />
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">{copy.edit.coverHint}</span>
        </div>
        <div className="grid gap-1.5">
          <span className={LABEL_TEXT_CLASS}>{copy.edit.fields.screenshots}</span>
          <DriveUploadImageList
            accept={['image/*']}
            appResourceId={record.agentId}
            controller={screenshotController}
            maxFiles={MAX_CATALOG_SCREENSHOTS}
            service={props.catalogImageService}
            value={toUploadValues(screenshots)}
            itemSizePx={80}
            disabled={submitting}
          />
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {copy.edit.screenshotsHint}
          </span>
        </div>
        <AgentCategorySelect
          categories={props.categories}
          value={categoryCode}
          onChange={setCategoryCode}
          disabled={submitting}
        />
        <Field label={copy.edit.fields.tags}>
          <input
            className={INPUT_CLASS}
            value={tags}
            onChange={(event) => setTags(event.target.value)}
          />
        </Field>
        <AgentPackageField
          agentKind={agentKind}
          engineId={engineId}
          distribution={distribution}
          agentId={record.agentId}
          disabled={submitting}
          onAgentKindChange={setAgentKind}
          onEngineChange={setEngineId}
          onDistributionChange={setDistribution}
        />
        <Field label={copy.edit.fields.manifest}>
          <textarea
            className={`${INPUT_CLASS} min-h-40 font-mono text-xs`}
            value={manifestText}
            onChange={(event) => setManifestText(event.target.value)}
            rows={8}
          />
        </Field>
      </form>
    </SurfaceDrawer>
  );
}

function parseTags(value: string): string[] {
  return value
    .split(',')
    .map((tag) => trim(tag))
    .filter((tag) => tag.length > 0);
}

type ManifestParseFailure = 'invalidJson' | 'notObject';

type ManifestParseResult =
  | { ok: true; manifest: Record<string, unknown> }
  | { ok: false; error: ManifestParseFailure };

function parseJsonRecord(value: string): ManifestParseResult {
  if (isBlank(value)) {
    return { ok: true, manifest: {} };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'notObject' };
  }
  return { ok: true, manifest: parsed as Record<string, unknown> };
}

export { AgentCategoriesPage } from './agentCategoriesPage.tsx';
export { AgentVisibilityPage } from './agentVisibilityPage.tsx';
export { ExpertsFeaturedPage } from './expertFeaturedPage.tsx';
export { ExpertTeamsPanel, ExpertTeamsTable } from './expertTeamsPanel.tsx';
export {
  AGENT_ADMIN_COPY,
  useAgentAdminCopy,
  useAgentAdminLocale,
  type AgentAdminCopy,
} from './agentAdminCopy.ts';
