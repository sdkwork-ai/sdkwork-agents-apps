import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bot,
  Ellipsis,
  MessageSquare,
  Palette,
  Plus,
  Sparkles,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  AgentChatView,
  AgentMarketplaceMobileView,
  AgentMarketplaceSearchView,
  AgentView,
  CreateAgentModal,
  CreateAgentView,
  MyAgentsView,
  ToastContainer,
  type Agent,
  type AgentConfig,
} from "@sdkwork/agents-h5-agents";
import {
  AssetDetailScreen,
  AssetsScreen,
  assetsRouteContributions,
} from "@sdkwork/agents-h5-assets";
import { AutomationScreen, automationRouteContributions } from "@sdkwork/agents-h5-automation";
import { CanvasScreen, canvasRouteContributions } from "@sdkwork/agents-h5-canvas";
import {
  ConnectorBrowseScreen,
  connectorRouteContributions,
} from "@sdkwork/agents-h5-connector";
import {
  ConversationHistoryScreen,
  ConversationScreen,
  conversationRouteContributions,
} from "@sdkwork/agents-h5-conversation";
import { CreativeScreen, creativeRouteContributions } from "@sdkwork/agents-h5-creative";
import { ExpertBrowseScreen, expertRouteContributions } from "@sdkwork/agents-h5-expert";
import {
  InspirationScreen,
  inspirationRouteContributions,
} from "@sdkwork/agents-h5-inspiration";
import { LibraryScreen, libraryRouteContributions } from "@sdkwork/agents-h5-library";
import {
  KnowledgeBrowseScreen,
  knowledgeRouteContributions,
} from "@sdkwork/agents-h5-knowledge";
import {
  MembershipScreen,
  membershipRouteContributions,
} from "@sdkwork/agents-h5-membership";
import { ProfileScreen, profileRouteContributions } from "@sdkwork/agents-h5-profile";
import { ProjectsScreen, projectsRouteContributions } from "@sdkwork/agents-h5-projects";
import { SkillBrowseScreen, skillRouteContributions } from "@sdkwork/agents-h5-skill";
import { settingsRouteContributions } from "@sdkwork/agents-h5-settings";
import {
  AGENTS_H5_PROFILE_LINKS,
  AGENTS_MOBILE_TABS,
  AGENT_CATALOG_EDITOR_ROUTE_ID,
  AGENT_CATALOG_LIST_ROUTE_ID,
  AGENT_MARKET_ROUTE,
  AGENT_MARKET_SEARCH_ROUTE,
  ASSETS_PATH,
  AUTOMATION_INDEX_ROUTE_ID,
  AUTOMATION_PATH,
  CANVAS_PATH,
  CHAT_ROUTE,
  CONVERSATION_CHAT_ROUTE_ID,
  CONVERSATION_LIST_PATH,
  CREATE_AGENT_ROUTE,
  CREATIVE_PATH,
  CREATIVE_STUDIO_ROUTE_ID,
  CONNECTORS_PATH,
  DISCOVER_INDEX_ROUTE_ID,
  DISCOVER_EXPERTS_PATH,
  DISCOVER_PATH,
  EXPERTS_PATH,
  INSPIRATION_PATH,
  KNOWLEDGE_PATH,
  LIBRARY_PATH,
  MEMBERSHIP_PATH,
  MY_AGENTS_ROUTE,
  PROFILE_INDEX_ROUTE_ID,
  PROFILE_PATH,
  PROJECTS_PATH,
  SETTINGS_PATH,
  SKILLS_PATH,
  assembleAgentsH5RouteRegistry,
  getAgentsShellLocale,
  translateAgentsShellText,
  type AgentsH5RouteContribution,
  type AgentsMobileTabId,
} from "@sdkwork/agents-h5-shell";

import { AuthGate } from "./components/AuthGate";
import { DiscoverHub } from "./components/DiscoverHub";
import { AgentsSettingsCenter } from "./settings/AgentsSettingsCenter";

/**
 * Route contribution for the pre-existing agent catalog surface.
 *
 * The catalog screen predates the conversation shell, so its contribution is
 * declared here instead of being retro-fitted into a capability package.
 */
const expertsRouteContribution: AgentsH5RouteContribution = {
  id: AGENT_CATALOG_LIST_ROUTE_ID,
  surface: "app",
  domain: "agents",
  capability: "catalog",
  screen: "list",
  path: EXPERTS_PATH,
  titleKey: "agents.mobile.tab.agents",
  auth: "required",
  permissionHint: "ai.agents.read",
  presentation: { h5Mobile: "tab" },
};

/** Agent create/edit surface mounted as a stack route behind the catalog. */
const agentEditorRouteContribution: AgentsH5RouteContribution = {
  id: AGENT_CATALOG_EDITOR_ROUTE_ID,
  surface: "app",
  domain: "agents",
  capability: "catalog",
  screen: "editor",
  path: `/${CREATE_AGENT_ROUTE}`,
  titleKey: "agents.mobile.tab.createAgent",
  auth: "required",
  permissionHint: "ai.agents.manage",
  presentation: { h5Mobile: "stack" },
};

/**
 * 发现 hub contribution.
 *
 * The hub is shell/navigation composition (it only lists capability routes), so
 * it is declared here beside the other root-owned contributions. Inspiration
 * and assets are no longer tab destinations; inspiration is reached from this
 * hub and assets from 我的 (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 7.1).
 */
const discoverRouteContribution: AgentsH5RouteContribution = {
  id: DISCOVER_INDEX_ROUTE_ID,
  surface: "app",
  domain: "agents",
  capability: "discover",
  screen: "index",
  path: DISCOVER_PATH,
  titleKey: "agents.mobile.tab.discover",
  auth: "required",
  presentation: { h5Mobile: "tab" },
};

/**
 * The single route registry assembled from every capability contribution.
 * Assembling in the root keeps capability packages independent of each other
 * (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` sections 4 and 7).
 */
const ROUTE_REGISTRY = assembleAgentsH5RouteRegistry([
  ...conversationRouteContributions,
  ...inspirationRouteContributions,
  ...creativeRouteContributions,
  ...assetsRouteContributions,
  ...canvasRouteContributions,
  ...libraryRouteContributions,
  ...projectsRouteContributions,
  ...automationRouteContributions,
  ...knowledgeRouteContributions,
  ...expertRouteContributions,
  ...skillRouteContributions,
  ...connectorRouteContributions,
  ...membershipRouteContributions,
  ...profileRouteContributions,
  ...settingsRouteContributions,
  expertsRouteContribution,
  agentEditorRouteContribution,
  discoverRouteContribution,
]);

/** Path behind a tab, resolved from the assembled registry. */function tabPath(routeId: string): string {
  return ROUTE_REGISTRY.find((contribution) => contribution.id === routeId)?.path ?? "/";
}

const TAB_GLYPH_ICONS: Readonly<Record<string, LucideIcon>> = {
  "message-square": MessageSquare,
  "wand-2": Palette,
  infinity: Bot,
  sparkles: Sparkles,
  "user-round": UserRound,
};

const TAB_ICONS = Object.fromEntries(
  AGENTS_MOBILE_TABS.map(
    (tab) => [tab.tab, TAB_GLYPH_ICONS[tab.glyph] ?? MessageSquare] as const,
  ),
) as Readonly<Record<AgentsMobileTabId, LucideIcon>>;

/**
 * Phone-width frame around the mobile shell.
 *
 * The standalone H5 root is opened from desktops as well (built-in preview,
 * plain browsers); constraining the shell to a phone width keeps the mobile
 * layout honest instead of stretching it across the whole viewport. The
 * backdrop outside the phone is a neutral tonal fill, never a dark surface.
 */
function MobileFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] justify-center bg-[var(--color-surface-muted,#EAF1FB)]">
      <div className="flex h-[100dvh] w-full max-w-[430px] flex-col overflow-hidden bg-[var(--color-bg-color,#F4F7FC)] text-[var(--color-text-main,#0A1B3D)]">
        {children}
      </div>
    </div>
  );
}

/** One bottom-bar item: blue on the active route, secondary text elsewhere. */
function AgentsMobileTabBar({ activeTab }: { activeTab: AgentsMobileTabId | null }) {
  const navigate = useNavigate();

  return (
    <nav className="flex shrink-0 items-stretch justify-around bg-[var(--color-surface-color,#FFFFFF)] px-1 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-1.5">
      {AGENTS_MOBILE_TABS.map((tab) => {
        const Icon = TAB_ICONS[tab.tab];
        const active = tab.tab === activeTab;
        return (
          <button
            key={tab.tab}
            type="button"
            onClick={() => navigate(tabPath(tab.routeId))}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl bg-[var(--color-primary-subtle,#E8F0FF)] px-1 py-1.5 text-[10px] font-medium text-[var(--color-icon-active,#165DFF)] transition-colors"
                : "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-medium text-[var(--color-icon-default,#5B6B88)] transition-colors hover:bg-[var(--color-surface-muted,#EAF1FB)] hover:text-[var(--color-icon-strong,#0A1B3D)]"
            }
          >
            <Icon
              size={20}
              aria-hidden
              fill={active ? "currentColor" : "none"}
            />
            <span className="truncate">{translateAgentsShellText(tab.labelKey)}</span>
          </button>
        );
      })}
    </nav>
  );
}

interface ChatRouteState {
  agent?: Agent;
}

/**
 * Conversation tab entry.
 *
 * The history screen opens a session by pushing `/` with `sessionId` state; the
 * controller already accepts an initial session, so no second transcript path is
 * introduced.
 */
function ConversationTabPage() {
  const location = useLocation();
  const state = (location.state ?? {}) as { sessionId?: string };
  return (
    <ConversationScreen {...(state.sessionId ? { initialSessionId: state.sessionId } : {})} />
  );
}

function AgentChatRoutePage() {
  const navigate = useNavigate();
  const { agentId = "" } = useParams();
  const location = useLocation();
  const state = (location.state ?? {}) as ChatRouteState;

  if (!agentId) {
    return <Navigate to="/" replace />;
  }

  return (
    <AgentChatView
      agentId={agentId}
      agentName={state.agent?.name}
      welcomeMessage={state.agent?.welcomeMessage}
      onBack={() => navigate("/")}
    />
  );
}

function AssetDetailRoutePage() {
  const navigate = useNavigate();
  const { assetId = "" } = useParams();

  if (!assetId) {
    return <Navigate to={ASSETS_PATH} replace />;
  }

  return <AssetDetailScreen assetId={assetId} onBack={() => navigate(-1)} />;
}

/**
 * Agents tab: the agent catalog behind a phone navbar.
 *
 * The navbar owns the primary create action (`+`) and one overflow dropdown
 * holding the two secondary agent surfaces that used to sit as text links
 * ("我的智能体" / "市场"); the category tabs belong to the page body directly
 * below it (`APP_MOBILE_REACT_UI_SPEC.md` section 5).
 */
function AgentsTabPage({
  onStartChat,
  onCreateAgent,
}: {
  onStartChat: (agent: Agent) => void;
  onCreateAgent: () => void;
}) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const title = translateAgentsShellText("agents.mobile.tab.agents");
  const createLabel = translateAgentsShellText("agents.mobile.tab.createAgent");
  const moreLabel = translateAgentsShellText("agents.mobile.nav.more");

  const menuItems = [
    {
      id: "my-agents",
      label: translateAgentsShellText("agents.mobile.tab.myAgents"),
      path: `/${MY_AGENTS_ROUTE}`,
    },
    {
      id: "market",
      label: translateAgentsShellText("agents.mobile.tab.market"),
      path: `/${AGENT_MARKET_ROUTE}`,
    },
  ] as const;

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-2 px-3">
        <h1 className="min-w-0 truncate px-1 text-[20px] font-semibold text-[var(--color-text-main,#0A1B3D)]">
          {title}
        </h1>
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            aria-label={createLabel}
            onClick={onCreateAgent}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-icon-strong,#0A1B3D)] transition-colors active:bg-[var(--color-surface-muted,#EAF1FB)]"
          >
            <Plus size={22} aria-hidden />
          </button>
          <div className="relative">
            <button
              type="button"
              aria-label={moreLabel}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-icon-strong,#0A1B3D)] transition-colors active:bg-[var(--color-surface-muted,#EAF1FB)]"
            >
              <Ellipsis size={22} aria-hidden />
            </button>
            {menuOpen ? (
              <>
                <button
                  type="button"
                  aria-hidden
                  tabIndex={-1}
                  onClick={() => setMenuOpen(false)}
                  className="fixed inset-0 z-20 cursor-default"
                />
                <div
                  role="menu"
                  aria-label={moreLabel}
                  className="absolute right-0 top-[calc(100%+6px)] z-30 w-36 overflow-hidden rounded-xl bg-[var(--color-surface-color,#FFFFFF)] py-1 ring-1 ring-[var(--color-surface-strong,#DCE8F9)]"
                >
                  {menuItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate(item.path);
                      }}
                      className="flex w-full items-center px-4 py-2.5 text-left text-[14px] font-medium text-[var(--color-text-primary,#0A1B3D)] transition-colors active:bg-[var(--color-surface-muted,#EAF1FB)]"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </header>
      <AgentView onStartChat={onStartChat} onCreateAgent={onCreateAgent} />
    </div>
  );
}

function AgentsMobileShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isCreateAgentModalOpen, setIsCreateAgentModalOpen] = useState(false);
  const [editAgentId, setEditAgentId] = useState<string | undefined>();

  /** Only the five tab surfaces show the bottom bar; stack pushes hide it. */
  const activeTab = useMemo<AgentsMobileTabId | null>(() => {
    const match = AGENTS_MOBILE_TABS.find((tab) => tabPath(tab.routeId) === location.pathname);
    return match?.tab ?? null;
  }, [location.pathname]);

  const openCreateAgent = () => setIsCreateAgentModalOpen(true);

  const openEditAgent = (id: string) => {
    setEditAgentId(id);
    navigate(`/${CREATE_AGENT_ROUTE}`);
  };

  const handleStandaloneStartChat = (agent: Agent) => {
    navigate(`/${CHAT_ROUTE}/${agent.id}`, { state: { agent } });
  };

  /** Mobile marketplace rows carry `AgentConfig`; map onto the route state shape. */
  const handleMobileStartChat = (agent: AgentConfig) => {
    navigate(`/${CHAT_ROUTE}/${agent.id}`, {
      state: {
        agent: {
          id: agent.id ?? "",
          name: agent.name,
          desc: agent.description,
          author: agent.author,
          users: agent.users,
          avatar: agent.avatar,
          welcomeMessage: agent.welcomeMessage,
        } satisfies Agent,
      },
    });
  };

  const profileLinks = AGENTS_H5_PROFILE_LINKS.map((link) => ({
    id: link.id,
    label: translateAgentsShellText(link.labelKey),
    path: link.path,
  }));

  const backLabel = translateAgentsShellText("agents.mobile.nav.back");

  /** Screen behind each tab route id (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` §4). */
  const renderTabScreen = (routeId: string): ReactNode => {
    switch (routeId) {
      case CONVERSATION_CHAT_ROUTE_ID:
        return <ConversationTabPage />;
      case AGENT_CATALOG_LIST_ROUTE_ID:
        return (
          <AgentsTabPage
            onStartChat={handleStandaloneStartChat}
            onCreateAgent={openCreateAgent}
          />
        );
      case CREATIVE_STUDIO_ROUTE_ID:
        return <CreativeScreen onOpenCanvas={() => navigate(CANVAS_PATH)} />;
      case DISCOVER_INDEX_ROUTE_ID:
        return <DiscoverHub onNavigate={(path) => navigate(path)} />;
      case PROFILE_INDEX_ROUTE_ID:
        return (
          <ProfileScreen
            links={profileLinks}
            onNavigate={(path) => navigate(path)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <MobileFrame>
      <ToastContainer />
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Routes>
          {AGENTS_MOBILE_TABS.map((tab) => (
            <Route key={tab.tab} path={tabPath(tab.routeId)} element={renderTabScreen(tab.routeId)} />
          ))}

          {/* Stack-pushed surfaces: the tab bar is intentionally hidden. */}
          <Route
            path={INSPIRATION_PATH}
            element={
              <InspirationScreen
                onBack={() => navigate(-1)}
                backLabel={backLabel}
              />
            }
          />
          <Route
            path={KNOWLEDGE_PATH}
            element={
              <KnowledgeBrowseScreen onBack={() => navigate(-1)} backLabel={backLabel} />
            }
          />
          <Route
            path={DISCOVER_EXPERTS_PATH}
            element={
              <ExpertBrowseScreen
                onBack={() => navigate(-1)}
                backLabel={backLabel}
                onStartChat={(agentId) => navigate(`/${CHAT_ROUTE}/${agentId}`)}
              />
            }
          />
          <Route
            path={SKILLS_PATH}
            element={
              <SkillBrowseScreen onBack={() => navigate(-1)} backLabel={backLabel} />
            }
          />
          <Route
            path={CONNECTORS_PATH}
            element={
              <ConnectorBrowseScreen onBack={() => navigate(-1)} backLabel={backLabel} />
            }
          />
          <Route
            path={ASSETS_PATH}
            element={
              <AssetsScreen onBack={() => navigate(-1)} backLabel={backLabel} />
            }
          />
          <Route path={`/${CHAT_ROUTE}/:agentId`} element={<AgentChatRoutePage />} />
          <Route path={`${ASSETS_PATH}/:assetId`} element={<AssetDetailRoutePage />} />
          <Route
            path={`/${CREATE_AGENT_ROUTE}`}
            element={
              <CreateAgentView
                initialAgentId={editAgentId}
                onBack={() => {
                  setEditAgentId(undefined);
                  navigate("/");
                }}
              />
            }
          />
          {/* Agent management surface: agent-domain parity with the PC workbench. */}
          <Route
            path={`/${MY_AGENTS_ROUTE}`}
            element={
              <MyAgentsView
                onStartChat={handleMobileStartChat}
                onCreateAgent={() => {
                  setEditAgentId(undefined);
                  navigate(`/${CREATE_AGENT_ROUTE}`);
                }}
                onEditAgent={openEditAgent}
                onBack={() => navigate("/")}
              />
            }
          />
          {/* Mobile marketplace surfaces (hosted standalone for verification). */}
          <Route
            path={`/${AGENT_MARKET_ROUTE}`}
            element={
              <AgentMarketplaceMobileView
                onStartChat={handleMobileStartChat}
                onCreateAgent={openCreateAgent}
                onSearch={() => navigate(`/${AGENT_MARKET_SEARCH_ROUTE}`)}
              />
            }
          />
          <Route
            path={`/${AGENT_MARKET_SEARCH_ROUTE}`}
            element={
              <AgentMarketplaceSearchView
                onStartChat={handleMobileStartChat}
                onBack={() => navigate(`/${AGENT_MARKET_ROUTE}`)}
              />
            }
          />

          {/* Secondary PC surfaces reached from 我的 (会员、资料库、项目、自动化、历史、设置). */}
          <Route
            path={MEMBERSHIP_PATH}
            element={<MembershipScreen onBack={() => navigate(-1)} backLabel={backLabel} />}
          />
          <Route
            path={LIBRARY_PATH}
            element={<LibraryScreen onBack={() => navigate(-1)} backLabel={backLabel} />}
          />
          <Route
            path={PROJECTS_PATH}
            element={<ProjectsScreen onBack={() => navigate(-1)} backLabel={backLabel} />}
          />
          <Route
            path={AUTOMATION_PATH}
            element={<AutomationScreen onBack={() => navigate(-1)} backLabel={backLabel} />}
          />
          <Route
            path={SETTINGS_PATH}
            element={
              <AgentsSettingsCenter
                locale={getAgentsShellLocale()}
                onBack={() => navigate(-1)}
                onOpenProfile={() => navigate(PROFILE_PATH)}
              />
            }
          />
          <Route
            path={CONVERSATION_LIST_PATH}
            element={
              <ConversationHistoryScreen
                onOpenSession={(sessionId) => navigate("/", { state: { sessionId } })}
                onBack={() => navigate(-1)}
                backLabel={backLabel}
              />
            }
          />
          <Route
            path={CANVAS_PATH}
            element={<CanvasScreen onBack={() => navigate(-1)} backLabel={backLabel} />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {activeTab ? <AgentsMobileTabBar activeTab={activeTab} /> : null}
      <CreateAgentModal
        isOpen={isCreateAgentModalOpen}
        onClose={() => setIsCreateAgentModalOpen(false)}
        onSuccess={(agentId) => {
          setIsCreateAgentModalOpen(false);
          setEditAgentId(agentId);
          navigate(`/${CREATE_AGENT_ROUTE}`);
        }}
      />
    </MobileFrame>
  );
}

export default function App() {
  return (
    <AuthGate>
      <BrowserRouter>
        <AgentsMobileShell />
      </BrowserRouter>
    </AuthGate>
  );
}
