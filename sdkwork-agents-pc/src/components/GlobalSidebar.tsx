import type { LucideIcon } from 'lucide-react';
import {
  Bot,
  Compass,
  Folder,
  Gem,
  Home,
  LayoutGrid,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { cn, translateAgentsPcText, type AgentsPcMessageTable } from '@sdkwork/agents-pc-commons';
import { SIDEBAR_TABS, type SidebarTab, type WorkbenchTab } from './workbenchTabs';

export type { WorkbenchTab } from './workbenchTabs';

interface GlobalSidebarProps {
  activeTab: WorkbenchTab;
  avatarBg: string;
  /** Tabs hidden by the embedding host (e.g. surfaces with no backend yet). */
  hiddenTabs?: readonly WorkbenchTab[];
  isTokenPlanOpen: boolean;
  onOpenTokenPlan: () => void;
  onOpenSettings: () => void;
  setActiveTab: (tab: WorkbenchTab) => void;
  showSidebarLogo: boolean;
  username: string;
}

interface SidebarItem {
  icon?: LucideIcon;
  id: SidebarTab;
  labelKey: string;
}

const SIDEBAR_ITEM_BY_TAB: Record<SidebarTab, Omit<SidebarItem, 'id'>> = {
  agents: { icon: Bot, labelKey: 'navAgents' },
  chat_session: { icon: MessageSquare, labelKey: 'navChat' },
  inspiration: { icon: Home, labelKey: 'navInspiration' },
  creative: { icon: Sparkles, labelKey: 'navCreative' },
  assets: { icon: Folder, labelKey: 'navAssets' },
  discover: { icon: Compass, labelKey: 'navDiscover' },
  canvas: { icon: LayoutGrid, labelKey: 'navCanvas' },
};

const SIDEBAR_ITEMS: SidebarItem[] = SIDEBAR_TABS.map((id) => ({
    id,
    ...SIDEBAR_ITEM_BY_TAB[id],
}));

/**
 * Self-contained rail copy.
 *
 * The workbench is also mounted by hosts that own their i18n provider (the
 * Cloud Router portal). Such a host may not register this package's `common`
 * catalog, in which case `t('navChat')` returns the raw key. The local table is
 * the fallback for that case; a host that DOES register the catalog keeps its
 * own copy because the resolved value wins.
 */
const RAIL_COPY: Readonly<Record<'zh-CN' | 'en-US', AgentsPcMessageTable>> = {
  'zh-CN': {
    navWorkspace: '工作区',
    navChat: '对话',
    navInspiration: '灵感',
    navCreative: '生成',
    navAssets: '资产',
    navDiscover: '发现',
    navCanvas: '画布',
    navAgents: 'Agent',
    navMembership: '开会员',
    settingsLabel: '设置',
  },
  'en-US': {
    navWorkspace: 'Workbench',
    navChat: 'Chat',
    navInspiration: 'Inspiration',
    navCreative: 'Generate',
    navAssets: 'Assets',
    navDiscover: 'Discover',
    navCanvas: 'Canvas',
    navAgents: 'Agent',
    navMembership: 'Go Pro',
    settingsLabel: 'Settings',
  },
};

interface SidebarRailItemProps {
  active: boolean;
  icon?: LucideIcon;
  label: string;
  onClick: () => void;
}

/**
 * One rail destination.
 *
 * Every entry — the workbench tabs and the membership (`Go Pro`) surface — draws
 * through this component, so the icon size, label metric, active fill, and the
 * left page indicator cannot drift between the workspace group and the footer
 * group.
 */
const SidebarRailItem: FC<SidebarRailItemProps> = ({
  active,
  icon: Icon,
  label,
  onClick,
}) => (
  <button
    aria-current={active ? 'page' : undefined}
    className={cn(
      'group relative flex w-full flex-col items-center justify-center rounded-xl py-3 transition-colors duration-[var(--ag-motion-duration-fast)]',
      active
        ? 'bg-[var(--ag-color-rail-active,#165DFF)] text-white'
        : 'text-[var(--ag-color-rail-text-muted,#7F91B0)] hover:bg-white/[0.06] hover:text-[var(--ag-color-rail-text,#C9D6EA)]',
    )}
    onClick={onClick}
    type="button"
  >
    {Icon ? (
      <Icon
        className="text-[var(--ag-color-icon-on-rail,#C9D6EA)] transition-colors duration-[var(--ag-motion-duration-fast)]"
        fill={active ? 'currentColor' : 'none'}
        size={20}
      />
    ) : (
      <span aria-hidden="true" className="h-5 w-5" />
    )}
    <span className="mt-1.5 text-[10px] font-medium tracking-wide">{label}</span>
    {active && <div aria-hidden="true" className="absolute bottom-[30%] left-0 top-[30%] w-[3px] bg-white/80" />}
  </button>
);

export const GlobalSidebar: FC<GlobalSidebarProps> = ({
activeTab,
avatarBg,
  hiddenTabs = [],
  isTokenPlanOpen,
  onOpenTokenPlan,
  onOpenSettings,
  setActiveTab,
showSidebarLogo,
username,
}) => {
  const { t } = useTranslation('common');
  const railLabel = (key: string): string => {
    const translated = t(key);
    return translated === key ? translateAgentsPcText(RAIL_COPY, key) : translated;
  };
  const visibleItems = SIDEBAR_ITEMS.filter((item) => !hiddenTabs.includes(item.id));
  return (
    <div className="relative z-50 flex h-full w-[68px] shrink-0 flex-col items-center bg-[var(--ag-color-rail,#0A1B3D)] py-4">
      {showSidebarLogo && (
          <div className="mb-6 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[var(--ag-color-primary,#165DFF)]">
            <Sparkles className="fill-[var(--ag-color-icon-on-primary,#FFFFFF)] text-[var(--ag-color-icon-on-primary,#FFFFFF)]" size={16} />
          </div>
      )}

      <nav aria-label={railLabel('navWorkspace')} className="flex min-h-0 w-full flex-1 flex-col gap-1 overflow-y-auto px-2">
        {visibleItems.map(({ id, icon, labelKey }) => {
            // The membership page replaces the tab body, so no tab is the current
            // page while it is open: the rail must not mark two entries active.
            const active = !isTokenPlanOpen && activeTab === id;
            return (
              <SidebarRailItem
                active={active}
                icon={icon}
                key={id}
                label={railLabel(labelKey)}
                onClick={() => setActiveTab(id)}
              />
            );
        })}
      </nav>

      <div className="mt-auto flex w-full flex-col items-center gap-3 px-2">
        <SidebarRailItem
          active={isTokenPlanOpen}
          icon={Gem}
          label={railLabel('navMembership')}
          onClick={onOpenTokenPlan}
        />

        <button
          aria-label={railLabel('settingsLabel')}
          className="group relative my-2"
          onClick={onOpenSettings}
          type="button"
        >
          <div className={cn('flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-xs font-bold transition-colors', avatarBg)}>
            {username.substring(0, 2).toUpperCase()}
          </div>
          <div className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--ag-color-primary,#165DFF)] text-[8px] font-bold text-[var(--ag-color-icon-on-primary,#FFFFFF)] ring-2 ring-[var(--ag-color-rail,#0A1B3D)]">1</div>
        </button>
      </div>
    </div>
  );
};
