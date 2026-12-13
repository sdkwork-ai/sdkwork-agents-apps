import React, { useState, useEffect, useRef } from 'react';
import {
  Terminal,
  Code,
  PenTool,
  Sparkles,
  Globe,
  Zap,
  Bot,
  Search,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@sdkwork/agents-h5-commons';
import { agentService } from '../services/AgentService';
import type { AgentConfig } from '../services/AgentService';
import { toast } from '../components/Toast';
import { t } from '../copy/mobileAgentTexts';

export interface Agent {
  id: string;
  name: string;
  desc: string;
  icon?: React.ReactNode;
  color?: string;
  author?: string;
  users?: string;
  avatar?: string;
  welcomeMessage?: string;
}

interface AgentViewProps {
  onStartChat: (agent: Agent) => void;
  /** Host-navigated create entry; when omitted the empty-state CTA is hidden. */
  onCreateAgent?: () => void;
}

/** One catalog category plus the backend tokens it also covers. */
interface AgentCategory {
  readonly id: string;
  /** Copy key; the label is resolved in the active locale at render time. */
  readonly labelKey: string;
  readonly aliases?: readonly string[];
}

/**
 * Catalog categories shown as the page's tab strip.
 *
 * `id` is the curated token; `aliases` are the older marketplace tokens the
 * same category used to be stored under, so a record keeps matching the tab
 * after the catalog token was renamed.
 */
const AGENT_CATEGORIES: readonly AgentCategory[] = [
  { id: 'all', labelKey: 'agents.mobile.catalog.category.all' },
  { id: 'tech', labelKey: 'agents.mobile.catalog.category.tech', aliases: ['coding'] },
  { id: 'writing', labelKey: 'agents.mobile.catalog.category.writing', aliases: ['create'] },
  { id: 'design', labelKey: 'agents.mobile.catalog.category.design', aliases: ['drawing'] },
  { id: 'office', labelKey: 'agents.mobile.catalog.category.office', aliases: ['work'] },
  { id: 'device', labelKey: 'agents.mobile.catalog.category.device' },
];

const PAGE_SIZE = 20;

function matchesCategory(agent: AgentConfig, categoryId: string): boolean {
  if (categoryId === 'all') {
    return true;
  }
  const category = AGENT_CATEGORIES.find((item) => item.id === categoryId);
  const tokens = category ? [category.id, ...(category.aliases ?? [])] : [categoryId];
  return Boolean(agent.categoryId && tokens.includes(agent.categoryId));
}

/**
 * Agents catalog page body.
 *
 * The page navbar (title, create action, overflow menu) is owned by the shell
 * route, so this screen only renders the category tab strip and the catalog
 * list below it — tabs sit directly under the navbar instead of inside a
 * desktop two-column layout.
 */
export const AgentView: React.FC<AgentViewProps> = ({ onStartChat, onCreateAgent }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [marketAgents, setMarketAgents] = useState<AgentConfig[]>([]);
  const [marketHasMore, setMarketHasMore] = useState(false);
  const [marketPage, setMarketPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMoreMarket, setLoadingMoreMarket] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const tabStripRef = useRef<HTMLDivElement>(null);

  const loadMarketPage = async (page: number, append: boolean, q?: string) => {
    if (page === 1 && !append) {
      setLoading(true);
    } else {
      setLoadingMoreMarket(true);
    }
    try {
      const result = await agentService.listAgentsPage({
        page,
        pageSize: PAGE_SIZE,
        scope: 'market',
        ...(q?.trim() ? { q: q.trim() } : {}),
      });
      setMarketAgents((prev) => (append ? [...prev, ...result.items] : result.items));
      setMarketHasMore(result.pageInfo.hasMore);
      setMarketPage(page);
    } catch {
      toast(t('agents.mobile.toast.loadFailed'), 'error');
    } finally {
      if (page === 1) {
        setLoading(false);
      } else {
        setLoadingMoreMarket(false);
      }
    }
  };

  useEffect(() => {
    void loadMarketPage(1, false);
  }, []);

  const skipInitialSearchReload = useRef(true);
  useEffect(() => {
    if (skipInitialSearchReload.current) {
      skipInitialSearchReload.current = false;
      return undefined;
    }
    const timer = window.setTimeout(() => {
      void loadMarketPage(1, false, searchQuery);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const getIcon = (iconName?: string) => {
    switch (iconName) {
      case 'Terminal': return <Terminal size={24} />;
      case 'PenTool': return <PenTool size={24} />;
      case 'Code': return <Code size={24} />;
      case 'Sparkles': return <Sparkles size={24} />;
      case 'Globe': return <Globe size={24} />;
      case 'Zap': return <Zap size={24} />;
      default: return <Bot size={24} />;
    }
  };

  const mapToAgent = (config: AgentConfig): Agent => ({
    id: config.id || '',
    name: config.name,
    desc: config.description,
    icon: getIcon(config.iconName),
    color: config.color || 'bg-[var(--color-primary,#165DFF)]',
    author: config.author || t('agents.mobile.catalog.self'),
    users: config.users || '0',
    avatar: config.avatar,
    welcomeMessage: config.welcomeMessage,
  });

  const visibleAgents = marketAgents.filter((agent) =>
    matchesCategory(agent, selectedCategory),
  );

  /** Keep the active tab centred inside the scrollable strip. */
  const selectCategory = (categoryId: string) => {
    setSelectedCategory(categoryId);
    const strip = tabStripRef.current;
    const tab = strip?.querySelector(`[data-category="${categoryId}"]`);
    if (strip && tab instanceof HTMLElement) {
      strip.scrollTo({
        left: tab.offsetLeft - strip.offsetWidth / 2 + tab.offsetWidth / 2,
        behavior: 'smooth',
      });
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--color-bg-color,#F4F7FC)]">
      {/* Category tabs: directly under the page navbar. */}
      <div
        ref={tabStripRef}
        role="tablist"
        aria-label={t('agents.mobile.catalog.categories')}
        className="shrink-0 overflow-x-auto px-4 pt-1"
        style={{ scrollbarWidth: 'none' }}
      >
        <div className="flex min-w-max items-center gap-6">
          {AGENT_CATEGORIES.map((category) => {
            const active = selectedCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                data-category={category.id}
                aria-selected={active}
                onClick={() => selectCategory(category.id)}
                className={cn(
                  'relative shrink-0 whitespace-nowrap pb-2.5 pt-1.5 text-[15px] transition-colors',
                  active
                    ? 'font-semibold text-[var(--color-primary,#165DFF)]'
                    : 'font-medium text-[var(--color-text-secondary,#5B6B88)]',
                )}
              >
                {t(category.labelKey)}
                {active ? (
                  <span
                    aria-hidden
                    className="absolute inset-x-0 bottom-0 mx-auto h-[3px] w-6 rounded-full bg-[var(--color-primary,#165DFF)]"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Catalog list: the only scroll container on this route. */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
        <div className="flex min-h-full flex-col">
          <div className="relative pt-3">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-icon-default,#5B6B88)]"
              size={16}
              aria-hidden
            />
            <input
              type="search"
              aria-label={t('agents.mobile.market.search.placeholder')}
              placeholder={t('agents.mobile.catalog.searchPlaceholder')}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-10 w-full rounded-full bg-[var(--color-surface-color,#FFFFFF)] pl-10 pr-4 text-[14px] text-[var(--color-text-primary,#0A1B3D)] outline-none placeholder:text-[var(--color-text-tertiary,#8A97AD)]"
            />
          </div>
          {loading ? (
            <div className="space-y-3 pt-3" aria-busy="true">
              {Array.from({ length: 4 }, (_, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 rounded-2xl bg-[var(--color-surface-color,#FFFFFF)] p-4 animate-pulse"
                >
                  <div className="h-12 w-12 shrink-0 rounded-2xl bg-[var(--color-surface-muted,#EAF1FB)]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/3 rounded bg-[var(--color-surface-muted,#EAF1FB)]" />
                    <div className="h-3 w-4/5 rounded bg-[var(--color-surface-muted,#EAF1FB)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : visibleAgents.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-8 py-10 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-[var(--color-surface-color,#FFFFFF)]">
                <Bot
                  className="text-[var(--color-icon-default,#5B6B88)]"
                  size={30}
                  aria-hidden
                />
              </div>
              <h3 className="mb-1 text-[16px] font-semibold text-[var(--color-text-primary,#0A1B3D)]">
                {searchQuery.trim()
                  ? t('agents.mobile.market.search.empty')
                  : t('agents.mobile.market.empty.title')}
              </h3>
              <p className="mb-6 max-w-[240px] text-[13px] leading-relaxed text-[var(--color-text-secondary,#5B6B88)]">
                {searchQuery.trim()
                  ? t('agents.mobile.catalog.emptySearchDesc')
                  : t('agents.mobile.market.empty.desc')}
              </p>
              {onCreateAgent && !searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={onCreateAgent}
                  className="h-10 rounded-full bg-[var(--color-primary,#165DFF)] px-7 text-[14px] font-medium text-white transition-transform active:scale-95"
                >
                  {t('agents.mobile.market.create')}
                </button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3 pt-3">
              {visibleAgents.map((config) => {
                const agent = mapToAgent(config);
                return (
                  <div
                    key={agent.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onStartChat(agent)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') onStartChat(agent);
                    }}
                    className="flex cursor-pointer flex-col rounded-2xl bg-[var(--color-surface-color,#FFFFFF)] p-4 transition-colors active:bg-[var(--color-surface-muted,#EAF1FB)]"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white',
                          agent.color,
                        )}
                      >
                        {agent.icon}
                      </div>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <h3 className="truncate text-[16px] font-semibold text-[var(--color-text-primary,#0A1B3D)]">
                          {agent.name}
                        </h3>
                        <p className="mt-0.5 truncate text-[12px] text-[var(--color-text-secondary,#5B6B88)]">
                          {agent.author} · {t('agents.mobile.catalog.usageCount', { count: agent.users ?? '0' })}
                        </p>
                      </div>
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center self-center rounded-full bg-[var(--color-primary-subtle,#E8F0FF)] text-[var(--color-primary,#165DFF)]">
                        <ChevronRight size={16} aria-hidden />
                      </div>
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--color-text-secondary,#5B6B88)]">
                      {agent.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {marketHasMore && !loading ? (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                className="rounded-full px-5 py-2 text-[13px] text-[var(--color-text-secondary,#5B6B88)] active:bg-[var(--color-surface-muted,#EAF1FB)]"
                disabled={loadingMoreMarket}
                onClick={() => void loadMarketPage(marketPage + 1, true)}
              >
                {loadingMoreMarket
                  ? t('agents.mobile.loadingMore')
                  : t('agents.mobile.catalog.loadMore')}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
