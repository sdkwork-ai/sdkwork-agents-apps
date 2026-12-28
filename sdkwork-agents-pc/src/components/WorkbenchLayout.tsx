import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType, type CSSProperties, type LazyExoticComponent } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import type { CreativeViewProps } from '@sdkwork/agents-pc-creative';
import {
  AGENTS_OPEN_TOKEN_PLAN_EVENT,
  AGENTS_TOKEN_PLAN_CLOSED_EVENT,
} from '@sdkwork/agents-pc-chat';
import {
  SDKWORK_AGENTS_PC_SESSION_CHANGED_EVENT,
  readAppSdkSessionTokens,
  resolveAppSdkDisplayName,
} from '@sdkwork/agents-pc-core/session';
import {
  creativeModelCatalogService,
  readProfileAvatarIndex,
  resetAgentLlmModelsCache,
  useTheme,
} from '@sdkwork/agents-pc-commons';
import { GlobalSidebar } from './GlobalSidebar';
import { AgentStatusIndicator } from './AgentStatusIndicator';
import { AgentsSettingsCenter } from '../settings/AgentsSettingsCenter';
import { resolveAgentsPcThemeMode } from '../settings/agentsSettings';
import { DEFAULT_WORKBENCH_TAB, isWorkbenchTab, type WorkbenchTab } from './workbenchTabs';
import { AGENTS_PAGE_IDS, resolvePageIdForWorkbenchTab } from './workbenchPages';
import {
  getAgentsWorkbenchNavigation,
  navigateWorkbenchMembership,
  navigateWorkbenchTab,
  resolveWorkbenchMembershipFromUrl,
  resolveWorkbenchLocationFromUrl,
  resolveWorkbenchTabFromLocation,
} from '../workbench/navigation';

const AgentWorkspace = lazy(async () => {
  const [agentsModule, knowledgebaseRuntime] = await Promise.all([
    import('../agents'),
    import('../bootstrap/knowledgebaseRuntime'),
  ]);
  knowledgebaseRuntime.initializeAgentsKnowledgebaseRuntime();
  return { default: agentsModule.AgentWorkspace };
});
const ChatView = lazy(() => import('@sdkwork/agents-pc-chat/ChatView').then((module) => ({ default: module.ChatView })));
const InspirationView = lazy(() => import('@sdkwork/agents-pc-inspiration').then((module) => ({ default: module.InspirationView })));
// Typed with its props: 生成 answers on `/playground/generate` plus the
// `image` / `video` / `music` sub-surfaces, which pin `defaultCreationMode`.
const CreativeView = lazy(() =>
  import('@sdkwork/agents-pc-creative').then((module) => ({ default: module.CreativeView })),
) as LazyExoticComponent<ComponentType<CreativeViewProps>>;
const AssetsView = lazy(() => import('@sdkwork/agents-pc-assets').then((module) => ({ default: module.AssetsView })));
const CanvasView = lazy(() => import('@sdkwork/agents-pc-canvas').then((module) => ({ default: module.CanvasView })));
const AgentsTokenPlanPage = lazy(() => import('@sdkwork/agents-pc-membership').then((module) => ({ default: module.AgentsTokenPlanPage })));
const DiscoverView = lazy(async () => {
  const [discoverModule, discoverRuntime] = await Promise.all([
    import('./DiscoverView'),
    import('../bootstrap/discoverRuntime'),
  ]);
  discoverRuntime.initializeAgentsDiscoverRuntime();
  return { default: discoverModule.DiscoverView };
});

const WORKBENCH_VIEW_BY_TAB: Record<WorkbenchTab, LazyExoticComponent<ComponentType>> = {
  agents: AgentWorkspace,
  chat_session: ChatView,
  inspiration: InspirationView,
  creative: CreativeView,
  assets: AssetsView,
  discover: DiscoverView,
  canvas: CanvasView,
};

const AVATAR_COLOR_TEMPLATES = [
  'bg-[var(--ag-color-primary,#165DFF)] text-white',
  'bg-emerald-500 text-white',
  'bg-violet-500 text-white',
  'bg-orange-500 text-white',
  'bg-rose-500 text-white',
  'bg-[var(--ag-color-rail,#0A1B3D)] text-[var(--ag-color-rail-text,#C9D6EA)]'
];

/**
 * Login-scope identity used to remount the workbench subtree when the
 * server-projected account/organization/login-scope changes. A token refresh
 * inside one scope keeps the key stable; switching TENANT ↔ ORGANIZATION or
 * organizations remounts the views and drops server-derived caches so the
 * previous scope's in-memory creative state cannot remain visible.
 */
function resolveWorkbenchSessionScopeKey(): string {
  const context = readAppSdkSessionTokens()?.context;
  if (!context?.tenantId || !context.userId) {
    return 'signed-out';
  }
  return [
    context.appId ?? '',
    context.tenantId,
    context.userId,
    context.loginScope ?? '',
    context.organizationId ?? '',
  ].join('|');
}

export type WorkbenchViewportMode = 'embedded' | 'fixed';

type WorkbenchLayoutStyle = CSSProperties & {
  '--sdkwork-agents-overlay-top-inset': string;
};

interface WorkbenchLayoutProps {
  /** Tabs hidden by the embedding host (e.g. surfaces with no backend yet). */
  hiddenTabs?: readonly WorkbenchTab[];
  overlayTopInset?: string;
  showSidebarLogo?: boolean;
  viewportMode?: WorkbenchViewportMode;
}

/** Loads the membership runtime shared by both Token Plan surfaces. */
function useTokenPlanRuntime(): () => void {
  return useCallback(() => {
    void import('../bootstrap/tokenPlanRuntime').then(({ initializeAgentsTokenPlanRuntime }) => {
      initializeAgentsTokenPlanRuntime();
    });
  }, []);
}

export const WorkbenchLayout = ({
  hiddenTabs = [],
  overlayTopInset = '0px',
  showSidebarLogo = true,
  viewportMode = 'fixed',
}: WorkbenchLayoutProps) => {
  // A host with a router (the Cloud Router portal) hands every sidebar tab its
  // own URL path; the URL then drives the selection so deep links and
  // Back/Forward work. The standalone client resolves to the default tab.
  const [activeTab, setActiveTab] = useState<WorkbenchTab>(resolveWorkbenchTabFromLocation);
  // A host URL may additionally pin the 生成 sub-surface (`/playground/image`,
  // `/playground/video`, `/playground/music`). Held in state so a plain
  // `/playground/generate` remount does not inherit a stale mode.
  const [creationMode, setCreationMode] = useState<string | undefined>(
    () => resolveWorkbenchLocationFromUrl().creationMode,
  );
  // The membership page is a first-class destination: a host that gives every
  // rail entry its own path resolves it from the URL (so a reload, a deep link,
  // and Back/Forward all reopen it). Without a host router the standalone
  // history port still owns `/membership`; a host with neither falls back to
  // in-memory state.
  const [isTokenPlanOpen, setIsTokenPlanOpen] = useState(resolveWorkbenchMembershipFromUrl);
  const [isTokenPlanOverlayOpen, setIsTokenPlanOverlayOpen] = useState(false);
  // An expert chosen from the 发现 hub binds the conversation tab to that agent.
  const [expertChatAgentId, setExpertChatAgentId] = useState<string | undefined>();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const { t: tCommon } = useTranslation('common');
  const initializeTokenPlanRuntime = useTokenPlanRuntime();
  const { setTheme } = useTheme();

  // A deep link or reload can land directly on the membership path, where no rail
  // click prepared the membership runtime (SDK clients, order services).
  useEffect(() => {
    if (isTokenPlanOpen) {
      initializeTokenPlanRuntime();
    }
  }, [isTokenPlanOpen, initializeTokenPlanRuntime]);

  // The platform settings value owns the application color mode, so a stored
  // preference is applied before the theme provider's own cache can win
  // (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3).
  useEffect(() => {
    setTheme(resolveAgentsPcThemeMode());
  }, [setTheme]);

  // A capability surface (the playground settings dialog) asks the shell to open
  // the platform settings center instead of rendering its own appearance and
  // language controls.
  useEffect(() => {
    const openSettings = () => setIsSettingsOpen(true);
    window.addEventListener('sdkwork-agents-open-settings', openSettings);
    return () => window.removeEventListener('sdkwork-agents-open-settings', openSettings);
  }, []);

  /**
   * Activates a sidebar tab.
   *
   * `switch-tab` events are dispatched by embedded surfaces (for example the
   * inspiration submit hand-off to the creative generation page) and must
   * always move the user to the target surface. A click on the rail is the only
   * caller that can be satisfied by the URL alone: the host router re-renders
   * this workbench from the new location.
   */
  const activateTab = useCallback((tab: WorkbenchTab, options?: { updateLocalState?: boolean }) => {
    setIsTokenPlanOpen(false);
    if (navigateWorkbenchTab(tab)) {
      if (options?.updateLocalState) {
        setActiveTab(tab);
      }
      return;
    }
    setActiveTab(tab);
  }, []);

  /**
   * Opens the membership (`Go Pro`) surface.
   *
   * The host router owns the path when it has one: it pushes `/membership`-style
   * location and re-renders this workbench from it, exactly like a rail tab, so
   * the page becomes a real history entry. Without a port the surface opens in
   * place, which is the standalone fallback.
   */
  const openTokenPlan = useCallback(() => {
    initializeTokenPlanRuntime();
    if (navigateWorkbenchMembership()) {
      return;
    }
    setIsTokenPlanOpen(true);
  }, [initializeTokenPlanRuntime]);

  // IAM owns the identity; only the avatar style is an account-scoped choice.
  const [username, setUsername] = useState(
    () => resolveAppSdkDisplayName() ?? tCommon('mockUserName'),
  );
  const [avatarIndex, setAvatarIndex] = useState(
    () => readProfileAvatarIndex(AVATAR_COLOR_TEMPLATES.length),
  );
  const [sessionScopeKey, setSessionScopeKey] = useState(resolveWorkbenchSessionScopeKey);
  const sessionScopeKeyRef = useRef(sessionScopeKey);

  const closeTokenPlanOverlay = useCallback(() => {
    setIsTokenPlanOverlayOpen(false);
    // A purchase (or an abandoned checkout) can change the balance; let the
    // chat surface re-read it once the overlay is gone.
    window.dispatchEvent(new CustomEvent(AGENTS_TOKEN_PLAN_CLOSED_EVENT));
  }, []);

  /**
   * Pulls the selection back from the host URL.
   *
   * An embedding host re-renders this workbench on its own navigation
   * (Back/Forward, a sidebar link, a programmatic push). React keeps this
   * component mounted across those navigations, so the URL is the input and a
   * `popstate`-equivalent must overwrite the local copy — without it the URL
   * would change while the visible surface stayed behind. Runs only when a
   * host port is configured: the standalone client has no URL to follow.
   */
  const syncFromHostLocation = useCallback(() => {
    if (!getAgentsWorkbenchNavigation()) {
      return;
    }
    const location = resolveWorkbenchLocationFromUrl();
    setIsTokenPlanOpen(resolveWorkbenchMembershipFromUrl());
    setActiveTab(location.tab);
    setCreationMode(location.creationMode);
  }, []);

  useEffect(() => {
    const syncProfile = () => {
      setUsername(resolveAppSdkDisplayName() ?? tCommon('mockUserName'));
      setAvatarIndex(readProfileAvatarIndex(AVATAR_COLOR_TEMPLATES.length));
      const nextScopeKey = resolveWorkbenchSessionScopeKey();
      if (sessionScopeKeyRef.current !== nextScopeKey) {
        sessionScopeKeyRef.current = nextScopeKey;
        // Server-derived model caches belong to the previous login scope;
        // discard them (including any in-flight snapshot) before remounting.
        creativeModelCatalogService.reset();
        resetAgentLlmModelsCache();
        setSessionScopeKey(nextScopeKey);
      }
    };
    const handleSwitchTab = (e: Event) => {
      const customEvent = e as CustomEvent<{ tab?: unknown }>;
      if (isWorkbenchTab(customEvent.detail?.tab)) {
        activateTab(customEvent.detail.tab, { updateLocalState: true });
      }
    };
    const handleOpenTokenPlanOverlay = () => {
      initializeTokenPlanRuntime();
      setIsTokenPlanOverlayOpen(true);
    };
    window.addEventListener(SDKWORK_AGENTS_PC_SESSION_CHANGED_EVENT, syncProfile);
    window.addEventListener('storage', syncProfile);
    window.addEventListener('switch-tab', handleSwitchTab);
    window.addEventListener(AGENTS_OPEN_TOKEN_PLAN_EVENT, handleOpenTokenPlanOverlay);
    // Both pushState/replaceState (a host router push) and Back/Forward land
    // here; the host router has already committed its new location by then.
    window.addEventListener('popstate', syncFromHostLocation);
    return () => {
      window.removeEventListener(SDKWORK_AGENTS_PC_SESSION_CHANGED_EVENT, syncProfile);
      window.removeEventListener('storage', syncProfile);
      window.removeEventListener('switch-tab', handleSwitchTab);
      window.removeEventListener(AGENTS_OPEN_TOKEN_PLAN_EVENT, handleOpenTokenPlanOverlay);
      window.removeEventListener('popstate', syncFromHostLocation);
    };
  }, [tCommon, initializeTokenPlanRuntime, activateTab, syncFromHostLocation]);

  useEffect(() => {
    if (!isTokenPlanOverlayOpen) {
      return;
    }
    // Lock background scrolling while the full-screen purchase page is open.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeTokenPlanOverlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isTokenPlanOverlayOpen, closeTokenPlanOverlay]);

  const avatarBg = AVATAR_COLOR_TEMPLATES[avatarIndex] || AVATAR_COLOR_TEMPLATES[0];
  const safeActiveTab = hiddenTabs.includes(activeTab) ? DEFAULT_WORKBENCH_TAB : activeTab;
  const ActiveWorkspace = WORKBENCH_VIEW_BY_TAB[safeActiveTab];
  // The 生成 surface owns creation-mode sub-surfaces. A host URL such as
  // `/playground/image` pins the composer to that mode; the plain
  // `/playground/generate` path leaves the composer on its own default.
  // `WORKBENCH_VIEW_BY_TAB` is typed prop-less, so the mode-bearing branch uses
  // the `CreativeView` component directly, where that prop is declared. `key`
  // is the mode: switching sub-surfaces remounts the page (and its composer)
  // instead of leaving it on the mode it initialized with.
  const workspace =
    safeActiveTab === 'discover'
      ? (
          <DiscoverView
            onOpenInspiration={() => activateTab('inspiration')}
            onStartChat={(agentId) => {
              setExpertChatAgentId(agentId);
              activateTab('chat_session');
            }}
          />
        )
      : safeActiveTab === 'chat_session' && expertChatAgentId
      ? (
          <ChatView
            agentId={expertChatAgentId}
            onBack={() => setExpertChatAgentId(undefined)}
          />
        )
      : safeActiveTab === 'creative' && creationMode
      ? <CreativeView key={creationMode} defaultCreationMode={creationMode} />
      : <ActiveWorkspace />;
  // Cross-client page identity: every client renders the same page system, so
  // the active page id is observable here for contract tests and automation.
  const activePageId = resolvePageIdForWorkbenchTab(safeActiveTab);
  const workbenchLayoutStyle: WorkbenchLayoutStyle = {
    '--sdkwork-agents-overlay-top-inset': overlayTopInset,
  };

  return (
    <div
      className={`sdkwork-agents-workbench flex min-h-0 w-full bg-[var(--ag-color-background,#F4F7FC)] font-sans text-[var(--ag-color-text-primary,#0A1B3D)] dark:bg-[#151517] dark:text-gray-100 overflow-hidden ${viewportMode === 'fixed' ? 'h-[100dvh]' : 'h-full'}`}
      style={workbenchLayoutStyle}
    >
      <AgentStatusIndicator />
      <GlobalSidebar
        activeTab={safeActiveTab}
        avatarBg={avatarBg}
        hiddenTabs={hiddenTabs}
        isTokenPlanOpen={isTokenPlanOpen}
        onOpenTokenPlan={openTokenPlan}
        setActiveTab={(tab) => activateTab(tab)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        showSidebarLogo={showSidebarLogo}
        username={username}
      />

      {/* Main Content Area */}
        <div
          key={sessionScopeKey}
          className="flex-1 w-0 flex flex-col relative overflow-hidden bg-[var(--ag-color-background,#F4F7FC)] dark:bg-[#151517]"
          data-page-id={isTokenPlanOpen ? AGENTS_PAGE_IDS.membershipCatalog : activePageId}
        >
          <Suspense fallback={<div className="flex flex-1 items-center justify-center text-sm text-[var(--ag-color-text-secondary,#5B6B88)]">{tCommon('loadingWorkbench')}</div>}>
            {isTokenPlanOpen ? (
              <AgentsTokenPlanPage />
            ) : (
              workspace
            )}
              </Suspense>
            </div>

              {isTokenPlanOverlayOpen && (
                <div
                  className="sdkwork-agents-token-plan-overlay fixed inset-0 z-[9999] flex h-[100dvh] w-full flex-col bg-[var(--ag-color-scrim)]"
                  role="dialog"
                  aria-modal="true"
                  aria-label={tCommon('tokenPlan', 'Token Plan')}
                >
                  <div className="relative flex h-full w-full flex-col overflow-hidden bg-[var(--ag-color-surface,#FFFFFF)]">
                    <button
                      aria-label={tCommon('close', 'Close')}
                      className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-icon-default,#5B6B88)] transition-colors hover:bg-[var(--ag-color-surface-strong,#DCE8F9)] hover:text-[var(--ag-color-text-primary,#0A1B3D)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ag-color-primary,#165DFF)]"
                      onClick={closeTokenPlanOverlay}
                      title={tCommon('close', 'Close')}
                      type="button"
                    >
                      <X aria-hidden size={18} />
                    </button>
                      {/* The membership page owns its own scroll container; a
                          second one here would nest scrollbars. */}
                      <div className="min-h-0 flex-1">
                        <Suspense fallback={<div className="flex h-full items-center justify-center text-sm text-[var(--ag-color-text-tertiary,#8A97AD)]">{tCommon('loadingMembership')}</div>}>
                          <AgentsTokenPlanPage />
                        </Suspense>
            </div>
            </div>
            </div>
      )}
              {isSettingsOpen && <AgentsSettingsCenter onClose={() => setIsSettingsOpen(false)} />}
    </div>
  );
};
