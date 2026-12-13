import {
  Bot,
  ChevronRight,
  Compass,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Server,
  Trash2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ToastContainer } from '../components/Toast';
import { AgentCreationFlow } from '../editor/AgentCreationFlow';
import { agentKindLabel } from '../editor/agentCreationModel';
import { agentService, type AgentConfig } from '../services/AgentService';
import { agentCategoryLabel } from '../services/agentTaxonomy';
import type { AgentKind } from '../services/agentRuntimeCatalog';
import { CreateAgentView } from './CreateAgentView';
import { t } from '../i18n';

import {
  AGENT_MARKET_CATEGORIES,
  filterMarketAgents,
  type AgentMarketCategoryId,
} from './agentCatalog';
import '../home.css';
import { AgentChatView } from './AgentChatView';

export type AgentCatalogScope = 'market' | 'mine';

interface AgentCatalogState {
  hasMore: boolean;
  items: AgentConfig[];
  page: number;
}

const EMPTY_CATALOG: AgentCatalogState = {
  hasMore: false,
  items: [],
  page: 1,
};

const AGENT_ACCENTS = [
  'bg-[#165DFF]',
  'bg-[#7C3AED]',
  'bg-[#00B42A]',
  'bg-[#FF7D00]',
] as const;

const KIND_FILTERS = [
  { id: 'all', labelKey: 'agents.catalog.home.kind.all' },
  { id: 'conversation', labelKey: 'agents.catalog.home.kind.conversation' },
  { id: 'local-execution', labelKey: 'agents.catalog.home.kind.localExecution' },
] as const;

const AGENT_STATUS_LABEL_KEYS: Record<string, string> = {
  draft: 'agents.catalog.home.status.draft',
  active: 'agents.catalog.home.status.active',
  disabled: 'agents.catalog.home.status.disabled',
  archived: 'agents.catalog.home.status.archived',
  deleted: 'agents.catalog.home.status.deleted',
};

/** Localized status chip; an unknown status still renders as the raw value. */
function agentStatusLabel(status: string): string {
  const key = AGENT_STATUS_LABEL_KEYS[status];
  return key ? t(key) : status;
}

function AgentAvatar({ agent, index }: { agent: AgentConfig; index: number }) {
  if (agent.avatar) {
    return <img alt="" className="h-full w-full object-cover" src={agent.avatar} />;
  }

  return (
    <div className={`flex h-full w-full items-center justify-center ${AGENT_ACCENTS[index % AGENT_ACCENTS.length]}`}>
      {agent.type === 'independent' ? <Server size={24} /> : <Bot size={24} />}
    </div>
  );
}

export interface AgentsHomePageProps {
  /**
   * Catalog scope shown first. Defaults to `market` so the standalone Agent
   * Studio keeps its discovery-first home; the user console passes `mine`
   * because that surface exists to manage the caller's own agents.
   */
  initialScope?: AgentCatalogScope;
  /**
   * Delegates the create action to the embedding host instead of opening the
   * local dialog. Hosts that own URL routing (e.g. the user console routing to
   * its full creation flow) pass this; omitting it keeps the self-contained
   * inline dialog the standalone app relies on.
   */
  onCreateRequest?: () => void;
  /** Same delegation contract as {@link AgentsHomePageProps.onCreateRequest}, for the edit action. */
  onEditRequest?: (agent: AgentConfig) => void;
  /**
   * Drops the conversation entry point entirely.
   *
   * A host that already provides agent conversations elsewhere (the Cloud Router
   * console sits next to a full workbench) turns this on so management stays the
   * only job of this surface — and so the chat transport is never bound here.
   */
  hideConversation?: boolean;
}

export function AgentsHomePage({
  initialScope = 'market',
  onCreateRequest,
  onEditRequest,
  hideConversation = false,
}: AgentsHomePageProps = {}) {
  const [scope, setScope] = useState<AgentCatalogScope>(initialScope);
  const [marketCategory, setMarketCategory] = useState<AgentMarketCategoryId>('all');
  const [catalog, setCatalog] = useState<AgentCatalogState>(EMPTY_CATALOG);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string>();
  const [creationOpen, setCreationOpen] = useState(false);
  const [flowAgent, setFlowAgent] = useState<AgentConfig>();
  const [inlineEditorAgentId, setInlineEditorAgentId] = useState<string>();
  const [kindFilter, setKindFilter] = useState<'all' | AgentKind>('all');
  const [chatAgent, setChatAgent] = useState<AgentConfig>();

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const loadPage = useCallback(async (page: number, append: boolean) => {
    append ? setLoadingMore(true) : setLoading(true);
    setError(undefined);

    try {
      const result = await agentService.listAgentsPage({
        page,
        pageSize: 20,
        scope,
        ...(debouncedQuery ? { q: debouncedQuery } : {}),
      });
      setCatalog((current) => ({
        hasMore: result.pageInfo.hasMore,
        items: append ? [...current.items, ...result.items] : result.items,
        page,
      }));
    } catch (loadError) {
      console.error('Failed to load agent catalog.', loadError);
      setError(t('agents.catalog.home.loadError'));
    } finally {
      append ? setLoadingMore(false) : setLoading(false);
    }
  }, [debouncedQuery, scope]);

  useEffect(() => {
    void loadPage(1, false);
  }, [loadPage]);

  /**
   * Kind and category filtering happen on the client, so a filter must see the
   * whole catalog rather than only the pages loaded so far. When a filter is
   * active we page through the remaining results once (`hasMore` drives the
   * loop and the cap prevents an unbounded scan); clearing the filter keeps the
   * already-loaded superset, so no refetch is needed.
   */
  const loadAllForFilterRef = useRef(false);
  useEffect(() => {
    loadAllForFilterRef.current = false;
  }, [debouncedQuery, scope]);
  useEffect(() => {
    const filtering = kindFilter !== 'all' || marketCategory !== 'all';
    if (
      !filtering ||
      !catalog.hasMore ||
      loading ||
      loadingMore ||
      loadAllForFilterRef.current
    ) {
      return;
    }
    loadAllForFilterRef.current = true;
    setLoadingMore(true);
    void (async () => {
      let page = catalog.page;
      let hasMore = true;
      for (let round = 0; round < 50 && hasMore; round += 1) {
        page += 1;
        const result = await agentService.listAgentsPage({
          page,
          pageSize: 20,
          scope,
          ...(debouncedQuery ? { q: debouncedQuery } : {}),
        });
        setCatalog((current) => ({
          hasMore: result.pageInfo.hasMore,
          items: [...current.items, ...result.items],
          page,
        }));
        hasMore = result.pageInfo.hasMore;
      }
    })()
      .catch((loadError) => {
        console.error('Failed to load the full agent catalog for filtering.', loadError);
        setError(t('agents.catalog.home.filterLoadError'));
      })
      .finally(() => setLoadingMore(false));
  }, [
    catalog.hasMore,
    catalog.page,
    debouncedQuery,
    kindFilter,
    loading,
    loadingMore,
    marketCategory,
    scope,
  ]);

  const handleDelete = async (agent: AgentConfig) => {
    if (
      !agent.id
      || !window.confirm(t('agents.catalog.home.deleteConfirm', { name: agent.name }))
    ) {
      return;
    }

    try {
      await agentService.deleteAgent(agent.id);
      setCatalog((current) => ({
        ...current,
        items: current.items.filter((item) => item.id !== agent.id),
      }));
    } catch (deleteError) {
      console.error('Failed to delete agent.', deleteError);
      setError(t('agents.catalog.home.deleteError'));
    }
  };

  const createAgent = useCallback(() => {
    if (onCreateRequest) {
      onCreateRequest();
      return;
    }
    // Creation starts with basic information; the flow then routes a local
    // agent to its archive upload and a conversation agent to this editor.
    setFlowAgent(undefined);
    setCreationOpen(true);
  }, [onCreateRequest]);

  const editAgent = useCallback((agent: AgentConfig) => {
    if (onEditRequest) {
      onEditRequest(agent);
      return;
    }
    // A local agent's definition is its archive: it is reconfigured by the
    // package flow instead of the prompt/model editor. Conversation agents open
    // the same editor page the console uses.
    if (agent.agentKind === 'local-execution') {
      setFlowAgent(agent);
      setCreationOpen(true);
      return;
    }
    if (agent.id) {
      setInlineEditorAgentId(agent.id);
    }
  }, [onEditRequest]);

  /**
   * Leaves the inline editor and refetches the list.
   *
   * Memoized because the editor's load effect depends on `onBack`; an inline
   * arrow would give it a new identity on every render and re-trigger the load.
   */
  const closeInlineEditor = useCallback(() => {
    setInlineEditorAgentId(undefined);
    void loadPage(1, false);
  }, [loadPage]);

  const visibleAgents = (
    scope === 'market'
      ? filterMarketAgents(catalog.items, marketCategory)
      : catalog.items
  ).filter(
    (agent) => kindFilter === 'all' || (agent.agentKind ?? 'conversation') === kindFilter,
  );

  if (!hideConversation && chatAgent?.id) {
    return (
      <AgentChatView
        agentId={chatAgent.id}
        agentName={chatAgent.name}
        welcomeMessage={chatAgent.welcomeMessage}
        onBack={() => setChatAgent(undefined)}
      />
    );
  }

  if (!onCreateRequest && inlineEditorAgentId) {
    return (
      <CreateAgentView
        initialAgentId={inlineEditorAgentId}
        onBack={closeInlineEditor}
      />
    );
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-white dark:bg-[#151517] text-slate-900 dark:text-zinc-100">
      <ToastContainer />

      <div className="sdkwork-agents-home-layout relative z-10 flex min-h-0 flex-1 flex-col md:flex-row">
        <aside className="sdkwork-agents-home-sidebar flex w-full shrink-0 bg-black/10 p-3 md:w-56 md:flex-col md:p-4">
          <button
            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition ${scope === 'market' ? 'bg-slate-900/[0.07] dark:bg-white/[0.07] text-slate-900 dark:text-white' : 'text-slate-500 dark:text-zinc-500 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.04] hover:text-slate-700 dark:hover:text-zinc-300'}`}
            onClick={() => setScope('market')}
            type="button"
          >
            <Compass className={scope === 'market' ? 'text-[#4080FF]' : ''} size={18} />
            {t('agents.catalog.home.discover')}
          </button>
          <button
            className={`ml-1 flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition md:ml-0 md:mt-1 ${scope === 'mine' ? 'bg-slate-900/[0.07] dark:bg-white/[0.07] text-slate-900 dark:text-white' : 'text-slate-500 dark:text-zinc-500 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.04] hover:text-slate-700 dark:hover:text-zinc-300'}`}
            onClick={() => setScope('mine')}
            type="button"
          >
            <Bot className={scope === 'mine' ? 'text-[#4080FF]' : ''} size={18} />
            {t('agents.catalog.home.mine')}
          </button>
        </aside>

        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative block w-full sm:max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-600" size={16} />
              <input
                className="w-full rounded-xl bg-slate-100 dark:bg-black/20 py-2.5 pl-10 pr-4 text-sm text-slate-800 dark:text-zinc-200 outline-none transition placeholder:text-slate-400 dark:placeholder:text-zinc-700 focus:bg-slate-50 dark:focus:bg-black/30"
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('agents.catalog.home.searchPlaceholder')}
                type="search"
                value={query}
              />
            </label>
            <button
              className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#165DFF] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#4080FF] active:bg-[#0E42D2] sm:ml-auto"
              onClick={createAgent}
              type="button"
            >
              <Plus size={17} />
              {t('agents.catalog.home.createAgent')}
            </button>
          </div>

          {scope === 'market' && (
            <div aria-label={t('agents.catalog.home.marketFilterLabel')} className="mb-6 flex gap-2 overflow-x-auto pb-1" role="group">
              {AGENT_MARKET_CATEGORIES.map((category) => (
                <button
                  aria-pressed={marketCategory === category.id}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${marketCategory === category.id ? 'bg-[#4080FF]/[0.09] text-[#4080FF]' : 'bg-slate-900/[0.025] dark:bg-white/[0.025] text-slate-500 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300'}`}
                  key={category.id}
                  onClick={() => setMarketCategory(category.id)}
                  type="button"
                >
                  {category.label}
                </button>
              ))}
            </div>
          )}

          <div aria-label={t('agents.catalog.home.kindFilterLabel')} className="mb-6 flex gap-2 overflow-x-auto pb-1" role="group">
            {KIND_FILTERS.map((filter) => (
              <button
                aria-pressed={kindFilter === filter.id}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${kindFilter === filter.id ? 'bg-[#00B42A]/[0.12] text-[#00A32A] dark:text-[#23C343]' : 'bg-slate-900/[0.025] dark:bg-white/[0.025] text-slate-500 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300'}`}
                key={filter.id}
                onClick={() => setKindFilter(filter.id)}
                type="button"
              >
                {t(filter.labelKey)}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-5 flex flex-col items-start justify-between gap-2 rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-200 sm:flex-row sm:items-center">
              <span>{error}</span>
              <button className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-semibold hover:text-slate-900 dark:hover:text-white" onClick={() => void loadPage(1, false)} type="button">
                <RefreshCw size={14} /> {t('agents.catalog.home.retry')}
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => <div className="h-48 animate-pulse rounded-2xl bg-slate-900/[0.025] dark:bg-white/[0.025]" key={index} />)}
            </div>
          ) : visibleAgents.length === 0 ? (
            <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl bg-slate-900/[0.02] dark:bg-white/[0.02] text-center">
              <Bot className="mb-4 text-slate-400 dark:text-zinc-700" size={38} />
              <p className="font-medium text-slate-700 dark:text-zinc-300">{t('agents.catalog.home.emptyTitle')}</p>
              <p className="mt-1 text-sm text-slate-400 dark:text-zinc-600">{scope === 'mine' ? t('agents.catalog.home.emptyMine') : t('agents.catalog.home.emptyMarket')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visibleAgents.map((agent, index) => (
                <article className="group flex min-h-52 flex-col rounded-2xl bg-white/95 dark:bg-[#151517]/90 p-5 transition hover:-translate-y-0.5 hover:bg-slate-50 dark:hover:bg-[#1B1B1E]" key={agent.id ?? `${agent.name}-${index}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="h-12 w-12 overflow-hidden rounded-xl text-white">
                      <AgentAvatar agent={agent} index={index} />
                    </div>
                    {scope === 'mine' && agent.id && (
                      <div className="flex opacity-0 transition group-hover:opacity-100">
                        <button aria-label={t('agents.catalog.home.editAgent', { name: agent.name })} className="rounded-lg p-2 text-slate-500 dark:text-zinc-500 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.06] hover:text-[#4080FF]" onClick={() => editAgent(agent)} type="button">
                          <Edit3 size={15} />
                        </button>
                        <button aria-label={t('agents.catalog.home.removeAgent', { name: agent.name })} className="rounded-lg p-2 text-slate-500 dark:text-zinc-500 hover:bg-rose-500/10 hover:text-rose-300" onClick={() => void handleDelete(agent)} type="button">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                  <h3 className="mt-4 truncate font-semibold text-slate-900 dark:text-zinc-100">{agent.name}</h3>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-medium">
                    <span className={`rounded-full px-2 py-0.5 ${agent.agentKind === 'local-execution' ? 'bg-[#00B42A]/[0.12] text-[#00A32A] dark:text-[#23C343]' : 'bg-[#4080FF]/[0.10] text-[#4080FF]'}`}>
                      {agentKindLabel(agent.agentKind)}
                    </span>
                    {agent.categoryId ? (
                      <span className="rounded-full bg-slate-900/[0.05] dark:bg-white/[0.06] px-2 py-0.5 text-slate-500 dark:text-zinc-400">
                        {agentCategoryLabel(agent.categoryId)}
                      </span>
                    ) : null}
                    {agent.agentKind === 'local-execution' && agent.runtimeEngine ? (
                      <span className="rounded-full bg-slate-900/[0.05] dark:bg-white/[0.06] px-2 py-0.5 text-slate-500 dark:text-zinc-400">
                        {agent.runtimeEngine} · zip
                      </span>
                    ) : null}
                    {agent.status && agent.status !== 'active' ? (
                      <span className="rounded-full bg-amber-500/[0.14] px-2 py-0.5 text-amber-600 dark:text-amber-400">
                        {agentStatusLabel(agent.status)}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 line-clamp-2 flex-1 text-sm leading-6 text-slate-500 dark:text-zinc-500">{agent.description || t('agents.catalog.home.noDescription')}</p>
                    <div className="mt-4 flex items-center justify-between pt-4 text-xs text-slate-400 dark:text-zinc-600">
                    <span className="flex items-center gap-1.5"><Users size={13} /> {agent.users || '0'}</span>
                    {agent.id ? (
                      <div className="flex items-center gap-3">
                        {!hideConversation && agent.agentKind !== 'local-execution' && <button className="flex items-center gap-1 text-slate-500 dark:text-zinc-400 hover:text-[#4080FF]" onClick={() => setChatAgent(agent)} type="button">{t('agents.catalog.home.chat')} <ChevronRight size={13} /></button>}
                        {scope === 'mine' && <button className="flex items-center gap-1 text-slate-500 dark:text-zinc-400 hover:text-[#4080FF]" onClick={() => editAgent(agent)} type="button">{agent.agentKind === 'local-execution' ? t('agents.catalog.home.updatePackage') : t('agents.catalog.home.configure')} <ChevronRight size={13} /></button>}
                      </div>
                    ) : (
                      <span>{agent.author || 'SDKWork'}</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          {catalog.hasMore && !loading && (
            <div className="flex justify-center py-8">
              <button className="rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.03] px-5 py-2.5 text-sm text-slate-500 dark:text-zinc-400 transition hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white disabled:opacity-50" disabled={loadingMore} onClick={() => void loadPage(catalog.page + 1, true)} type="button">
                {loadingMore ? t('agents.catalog.home.loading') : t('agents.catalog.home.loadMore')}
              </button>
            </div>
          )}
        </main>
      </div>

      <AgentCreationFlow
        existingAgent={flowAgent}
        key={flowAgent?.id ?? 'create'}
        onClose={() => {
          setCreationOpen(false);
          setFlowAgent(undefined);
        }}
        onCompleted={() => {
          setCreationOpen(false);
          setFlowAgent(undefined);
          setScope('mine');
          void loadPage(1, false);
        }}
        onContinueToEditor={(agent) => {
          setCreationOpen(false);
          setFlowAgent(undefined);
          if (agent.id) {
            setInlineEditorAgentId(agent.id);
          }
        }}
        open={creationOpen}
      />
    </div>
  );
}
