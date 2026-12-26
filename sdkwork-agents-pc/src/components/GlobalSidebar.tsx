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
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

/** Gap between the rail edge and a hover label. */
const RAIL_TOOLTIP_GAP = 8;

/** Half the height of one hover-label line, used to keep it on screen. */
const RAIL_TOOLTIP_HALF_HEIGHT = 18;

interface RailTooltipPosition {
  readonly left: number;
  readonly top: number;
}

/**
 * Measures the hover/focus label for one icon-only rail control.
 *
 * The rail scrolls internally (`overflow-y-auto`), which clips an absolutely
 * positioned child, so the label is portaled to the document body and placed
 * from the control's live viewport rect. Scrolling or resizing invalidates that
 * measurement, so the label hides instead of drifting.
 */
const useRailTooltip = () => {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<RailTooltipPosition | null>(null);

  const hide = useCallback(() => {
    setPosition(null);
  }, []);

  const show = useCallback(() => {
    const anchor = anchorRef.current;
    const rect = anchor?.getBoundingClientRect();
    if (!anchor || !rect) {
      return;
    }
    // Anchor to the rail edge, not the control: the control is inset by the
    // rail padding, so a control-relative gap would overlap the rail itself.
    const railRight =
      anchor.closest<HTMLElement>('[data-agents-sidebar-rail]')?.getBoundingClientRect().right ??
      rect.right;
    const center = rect.top + rect.height / 2;
    setPosition({
      left: Math.max(rect.right, railRight) + RAIL_TOOLTIP_GAP,
      top: Math.min(
        Math.max(center, RAIL_TOOLTIP_HALF_HEIGHT),
        window.innerHeight - RAIL_TOOLTIP_HALF_HEIGHT,
      ),
    });
  }, []);

  useEffect(() => {
    if (!position) {
      return;
    }
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [hide, position]);

  return {
    bind: { onBlur: hide, onFocus: show, onMouseEnter: show, onMouseLeave: hide },
    hide,
    position,
    ref: anchorRef,
  };
};

interface RailTooltipProps {
  label: string;
  position: RailTooltipPosition | null;
}

/**
 * Hover label for an icon-only rail control.
 *
 * Decorative only: the control itself carries the same text as its
 * `aria-label`, so the label stays `aria-hidden` and assistive technology never
 * hears it twice.
 */
const RailTooltip: FC<RailTooltipProps> = ({ label, position }) =>
  position
    ? createPortal(
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[999] -translate-y-1/2 whitespace-nowrap rounded-md bg-[#111318] px-2 py-1 text-[12px] font-medium leading-none text-white ring-1 ring-white/10"
          style={{ left: position.left, top: position.top }}
        >
          {label}
        </div>,
        document.body,
      )
    : null;

interface SidebarRailItemProps {
  active: boolean;
  icon?: LucideIcon;
  label: string;
  onClick: () => void;
}

/**
 * One rail destination.
 *
 * The rail is icon-only, like a WeChat-style application rail: the active
 * entry is a soft rounded fill with a bright glyph, and there is deliberately no
 * left edge indicator and no permanent text label. Every entry — the workbench
 * tabs and the membership (`Go Pro`) surface — draws through this component, so
 * icon size, hit area, hover treatment, and label placement cannot drift between
 * the workspace group and the footer group.
 */
const SidebarRailItem: FC<SidebarRailItemProps> = ({
  active,
  icon: Icon,
  label,
  onClick,
}) => {
  const tooltip = useRailTooltip();
  return (
    <>
      <button
        {...tooltip.bind}
        aria-current={active ? 'page' : undefined}
        aria-label={label}
        className={cn(
          'group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors duration-[var(--ag-motion-duration-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70',
          active
            ? 'bg-white/[0.12] text-white'
            : 'text-[var(--ag-color-rail-text-muted,#7F91B0)] hover:bg-white/[0.06] hover:text-[var(--ag-color-rail-text,#C9D6EA)]',
        )}
        onClick={() => {
          tooltip.hide();
          onClick();
        }}
        ref={tooltip.ref}
        type="button"
      >
        {Icon ? (
          <Icon
            aria-hidden="true"
            className={active ? 'fill-current' : undefined}
            size={22}
          />
        ) : (
          <span aria-hidden="true" className="h-[22px] w-[22px]" />
        )}
      </button>
      <RailTooltip label={label} position={tooltip.position} />
    </>
  );
};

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
  const settingsTooltip = useRailTooltip();
  const railLabel = (key: string): string => {
    const translated = t(key);
    return translated === key ? translateAgentsPcText(RAIL_COPY, key) : translated;
  };
  const settingsLabel = railLabel('settingsLabel');
  const visibleItems = SIDEBAR_ITEMS.filter((item) => !hiddenTabs.includes(item.id));
  return (
    <div
      className="relative z-50 flex h-full w-[68px] shrink-0 flex-col items-center bg-[var(--ag-color-rail,#0A1B3D)] py-4"
      data-agents-sidebar-rail=""
    >
      {showSidebarLogo && (
          <div className="mb-6 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[var(--ag-color-primary,#165DFF)]">
            <Sparkles className="fill-[var(--ag-color-icon-on-primary,#FFFFFF)] text-[var(--ag-color-icon-on-primary,#FFFFFF)]" size={16} />
          </div>
      )}

      <nav aria-label={railLabel('navWorkspace')} className="flex min-h-0 w-full flex-1 flex-col items-center gap-1.5 overflow-y-auto px-2">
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
          {...settingsTooltip.bind}
          aria-label={settingsLabel}
          className="group relative my-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          onClick={() => {
            settingsTooltip.hide();
            onOpenSettings();
          }}
          ref={settingsTooltip.ref}
          type="button"
        >
          <div className={cn('flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-xs font-bold transition-colors', avatarBg)}>
            {username.substring(0, 2).toUpperCase()}
          </div>
          <div className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--ag-color-primary,#165DFF)] text-[8px] font-bold text-[var(--ag-color-icon-on-primary,#FFFFFF)] ring-2 ring-[var(--ag-color-rail,#0A1B3D)]">1</div>
        </button>
        <RailTooltip label={settingsLabel} position={settingsTooltip.position} />
      </div>
    </div>
  );
};
