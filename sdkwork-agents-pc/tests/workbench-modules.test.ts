import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  agentsWorkbenchChatCatalog,
  agentsWorkbenchI18nCatalogs,
} from '../packages/sdkwork-agents-pc-commons/src/i18n';

import {
  DEFAULT_WORKBENCH_TAB,
  isWorkbenchTab,
  SIDEBAR_TABS,
  WORKBENCH_TABS,
} from '../src/components/workbenchTabs';

test('registers Chat first and places Agent immediately after Canvas', () => {
  assert.deepEqual(WORKBENCH_TABS, [
    'chat_session',
    'inspiration',
    'creative',
    'assets',
    'discover',
    'canvas',
    'agents',
  ]);
});

test('opens Chat by default', () => {
  assert.equal(DEFAULT_WORKBENCH_TAB, 'chat_session');
});

test('keeps every registered workbench module reachable from the sidebar', () => {
  assert.equal(isWorkbenchTab('presentation'), false);
  assert.deepEqual(SIDEBAR_TABS, WORKBENCH_TABS);
});

test('opens the Agents-owned Token Plan from the membership sidebar action', () => {
  const layoutSource = readFileSync(
    new URL('../src/components/WorkbenchLayout.tsx', import.meta.url),
    'utf8',
  );
  const sidebarSource = readFileSync(
    new URL('../src/components/GlobalSidebar.tsx', import.meta.url),
    'utf8',
  );
  const tokenPlanPageSource = readFileSync(
    new URL(
      '../packages/sdkwork-agents-pc-membership/src/AgentsTokenPlanPage.tsx',
      import.meta.url,
    ),
    'utf8',
  );
  const tokenPlanSurfaceSource = readFileSync(
    new URL(
      '../packages/sdkwork-agents-pc-membership/src/AgentsTokenPlanSurface.tsx',
      import.meta.url,
    ),
    'utf8',
  );

  assert.match(layoutSource, /import\('@sdkwork\/agents-pc-membership'\)/);
  // The membership page replaces the active workspace while it is open; the
  // workspace itself may be a creation-mode-pinned 生成 surface.
  assert.match(layoutSource, /isTokenPlanOpen \? \(?\s*<AgentsTokenPlanPage \/>/);
  assert.match(layoutSource, /const workspace =[\s\S]*?<ActiveWorkspace \/>;/);
  // A sidebar activation closes the membership page before selecting the tab.
  // The selection runs through the navigation port so a host router can give
  // each tab its own URL; without a port it falls back to local state.
  assert.match(
    layoutSource,
    /const activateTab = useCallback\(\(tab: WorkbenchTab[\s\S]*?setIsTokenPlanOpen\(false\);[\s\S]*?setActiveTab\(tab\);/,
  );
  // The rail entry is a page destination: the click asks the navigation port
  // first so the standalone history (or a host router) owns the URL, and only an
  // unconfigured port falls back to in-memory state.
  assert.match(layoutSource, /if \(navigateWorkbenchMembership\(\)\) \{/);
  assert.match(sidebarSource, /onClick=\{onOpenTokenPlan\}/);
  // Every rail entry draws through the shared rail button, so the membership
  // entry cannot drift in size, weight, or active treatment.
  assert.match(sidebarSource, /aria-current=\{active \? 'page' : undefined\}/);
  assert.match(sidebarSource, /active=\{isTokenPlanOpen\}/);
  assert.match(tokenPlanPageSource, /AgentsTokenPlanSurface/);
  assert.match(tokenPlanPageSource, /data-agents-token-plan-page/);
  assert.match(tokenPlanSurfaceSource, /SdkworkSubscriptionCatalogPage/);
  assert.match(tokenPlanSurfaceSource, /checkoutPort=\{runtime\.checkoutService\}/);
  // The catalog renders the same audience switch as the Cloud Router portal:
  // 个人订阅 / 团队订阅 / 天使会员 / 私董会会员. Team is host-owned (the shared
  // surface has no transport), angel and board are program-gated by the shared
  // page, so all three capabilities are always handed over.
  assert.match(tokenPlanSurfaceSource, /angel=\{angel\}/);
  assert.match(tokenPlanSurfaceSource, /board=\{board\}/);
  assert.match(tokenPlanSurfaceSource, /team=\{team\}/);
  assert.match(tokenPlanSurfaceSource, /runtime\.teamSubscription/);
  assert.match(tokenPlanSurfaceSource, /hasSdkworkMembershipSession\(\)/);
  // The page chrome mirrors the Cloud Router token-plan page: one centered
  // title above the shared surface, in the same max width and padding.
  assert.match(tokenPlanPageSource, /mx-auto w-full max-w-7xl px-4 py-10 md:px-6 lg:px-8/);
  assert.match(tokenPlanPageSource, /<header className="text-center">/);
  assert.match(tokenPlanSurfaceSource, /mx-auto w-full max-w-7xl px-4 py-10 md:px-6 lg:px-8/);
});

test('keeps the sidebar footer free of unused actions and membership counts', () => {
  const sidebarSource = readFileSync(
    new URL('../src/components/GlobalSidebar.tsx', import.meta.url),
    'utf8',
  );

  assert.match(sidebarSource, /icon=\{Gem\}/);
  assert.doesNotMatch(sidebarSource, />60<\/span>/);
  assert.doesNotMatch(sidebarSource, /\bBell\b/);
  assert.doesNotMatch(sidebarSource, /\bTerminal\b/);
  assert.doesNotMatch(sidebarSource, /\bSlidersHorizontal\b/);
});

test('fills the active workbench rail icon', () => {
  const sidebarSource = readFileSync(
    new URL('../src/components/GlobalSidebar.tsx', import.meta.url),
    'utf8',
  );

  assert.match(sidebarSource, /className=\{active \? 'fill-current' : undefined\}/);
});

test('Token Plan uses public SDKWork services and the shared global TokenManager', () => {
  const bootstrapSource = readFileSync(
    new URL('../src/bootstrap/tokenPlanRuntime.ts', import.meta.url),
    'utf8',
  );
  const sdkBootstrapSource = readFileSync(
    new URL('../src/bootstrap/tokenPlanSdk.ts', import.meta.url),
    'utf8',
  );
  const membershipPackageRoot = new URL(
    '../packages/sdkwork-agents-pc-membership/src/',
    import.meta.url,
  );
  const featureSource = [
    'AgentsTokenPlanPage.tsx',
    'AgentsTokenPlanSurface.tsx',
    'TokenPlanModals.tsx',
    'memberSummary.ts',
    'notify.tsx',
    'runtime.ts',
  ].map((file) => readFileSync(new URL(file, membershipPackageRoot), 'utf8')).join('\n');

  assert.match(bootstrapSource, /import\('\.\/tokenPlanSdk'\)/);
  assert.match(sdkBootstrapSource, /getSdkworkChatGlobalTokenManager/);
  assert.match(sdkBootstrapSource, /bootstrapSdkworkMembershipAppService/);
  assert.match(sdkBootstrapSource, /bootstrapSdkworkOrderAppService/);
  assert.match(sdkBootstrapSource, /configureSdkworkOrderSessionTokenProvider\(readTokens\)/);
  assert.match(featureSource, /@sdkwork\/membership-pc-subscription\/catalog/);
  assert.match(featureSource, /@sdkwork\/order-pc-checkout/);
  assert.match(featureSource, /@sdkwork\/order-pc-recharge/);
  assert.doesNotMatch(featureSource, /\bfetch\s*\(/);
  assert.doesNotMatch(featureSource, /axios/);
  assert.doesNotMatch(featureSource, /Authorization|Access-Token/);

  // The organization (team) port is host wiring: it lives in the composition
  // layer, is built from the bootstrap-owned generated membership client plus
  // the IAM runtime's appbase client and the order checkout, and it never
  // duplicates transport code.
  const teamPortSource = readFileSync(
    new URL('../src/bootstrap/agentsTeamSubscriptionPort.ts', import.meta.url),
    'utf8',
  );
  const membershipAppSdkSource = readFileSync(
    new URL('../src/bootstrap/membershipAppSdk.ts', import.meta.url),
    'utf8',
  );
  assert.match(sdkBootstrapSource, /createAgentsTeamSubscriptionPort\(/);
  assert.match(sdkBootstrapSource, /teamSubscription: createAgentsTeamSubscriptionPort/);
  assert.match(sdkBootstrapSource, /getAgentsPcAppbaseAppClient/);
  assert.match(membershipAppSdkSource, /createClient/);
  assert.match(membershipAppSdkSource, /getSdkworkChatGlobalTokenManager/);
  assert.match(teamPortSource, /SdkworkTeamSubscriptionPort/);
  assert.match(teamPortSource, /normalizeSdkworkTeamError/);
  assert.match(teamPortSource, /startCheckout/);
  assert.doesNotMatch(teamPortSource, /\bfetch\s*\(/);
  assert.doesNotMatch(teamPortSource, /Authorization|Access-Token/);
});

test('exports the same complete workbench used by the standalone app', () => {
  const packageManifest = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
  ) as { exports: Record<string, { import: string }> };
  const appSource = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const workbenchSource = readFileSync(
    new URL('../src/workbench/AgentsWorkbench.tsx', import.meta.url),
    'utf8',
  );
  const layoutSource = readFileSync(
    new URL('../src/components/WorkbenchLayout.tsx', import.meta.url),
    'utf8',
  );
  const sidebarSource = readFileSync(
    new URL('../src/components/GlobalSidebar.tsx', import.meta.url),
    'utf8',
  );
  const runtimeSource = readFileSync(
    new URL('../src/workbench/runtime.ts', import.meta.url),
    'utf8',
  );
  const portsSource = readFileSync(
    new URL('../src/workbench/ports.ts', import.meta.url),
    'utf8',
  );

  assert.equal(packageManifest.exports['./workbench']?.import, './src/workbench/index.ts');
  assert.equal(packageManifest.exports['./workbench/i18n']?.import, './src/workbench/i18n.ts');
  assert.match(appSource, /<AgentsWorkbench viewportMode="fixed" \/>/);
  assert.match(workbenchSource, /import '\.\/embedded\.css';/);
  assert.doesNotMatch(workbenchSource, /AgentsWorkbenchI18nProvider/);
  assert.match(workbenchSource, /overlayTopInset = '0px'/);
  assert.match(workbenchSource, /overlayTopInset=\{overlayTopInset\}/);
  assert.match(workbenchSource, /showSidebarLogo = true/);
  assert.match(workbenchSource, /showSidebarLogo=\{showSidebarLogo\}/);
  assert.match(workbenchSource, /viewportMode=\{viewportMode\}/);
  assert.match(layoutSource, /sdkwork-agents-workbench/);
  assert.match(layoutSource, /--sdkwork-agents-overlay-top-inset/);
  assert.match(layoutSource, /showSidebarLogo=\{showSidebarLogo\}/);
  assert.match(sidebarSource, /\{showSidebarLogo && \(/);
  assert.match(runtimeSource, /configureAgentsWorkbenchPorts/);
  assert.match(portsSource, /configureChatAgentPort/);
  assert.match(portsSource, /configureProjectPort/);
});

test('exports Agents catalogs without registering a global i18next instance', () => {
  const i18nSource = readFileSync(
    new URL('../packages/sdkwork-agents-pc-commons/src/i18n/index.ts', import.meta.url),
    'utf8',
  );

  assert.deepEqual(
    agentsWorkbenchI18nCatalogs.map((catalog) => catalog.namespace),
    ['chat', 'settings', 'common'],
  );
  assert.equal(agentsWorkbenchChatCatalog.resolveMessages('en-US').newChat, 'New Chat');
  assert.equal(
    agentsWorkbenchChatCatalog.resolveMessages('en-US').welcomeDescription,
    'I can write code, answer questions, analyze images, and help you explore any topic.',
  );
  assert.doesNotMatch(i18nSource, /initReactI18next|createInstance|I18nextProvider/);
});

test('sizes the empty Chat state from the workbench container', () => {
  const embeddedStyles = readFileSync(
    new URL('../src/workbench/embedded.css', import.meta.url),
    'utf8',
  );
  const messageListSource = readFileSync(
    new URL(
      '../packages/sdkwork-agents-pc-chat/src/components/MessageList.tsx',
      import.meta.url,
    ),
    'utf8',
  );

  assert.match(embeddedStyles, /container-type: size/);
  assert.match(messageListSource, /100cqh-200px/);
  assert.doesNotMatch(messageListSource, /100vh-200px/);
});

test('keeps full-screen workbench overlays below a configured host header', () => {
  const embeddedStyles = readFileSync(
    new URL('../src/workbench/embedded.css', import.meta.url),
    'utf8',
  );
  const previewSources = [
    '../packages/sdkwork-agents-pc-assets/src/components/AssetDetailModal.tsx',
    '../packages/sdkwork-agents-pc-inspiration/src/components/ImageDetailModal.tsx',
    '../packages/sdkwork-agents-pc-inspiration/src/components/VideoDetailModal.tsx',
    '../packages/sdkwork-agents-pc-commons/src/components/creative/ImageLightbox.tsx',
  ].map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'));

  assert.match(embeddedStyles, /\.sdkwork-agents-workbench \.fixed\.inset-0/);
  assert.match(
    embeddedStyles,
    /top: var\(--sdkwork-agents-overlay-top-inset, 0px\)/,
  );
  for (const previewSource of previewSources) {
    assert.match(previewSource, /fixed inset-0/);
  }
});

test('removes Presentation from the workbench application composition', () => {
  const sidebarSource = readFileSync(
    new URL('../src/components/GlobalSidebar.tsx', import.meta.url),
    'utf8',
  );
  const layoutSource = readFileSync(
    new URL('../src/components/WorkbenchLayout.tsx', import.meta.url),
    'utf8',
  );
  const packageManifest = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
  );
  const componentSpec = JSON.parse(
    readFileSync(new URL('../specs/component.spec.json', import.meta.url), 'utf8'),
  );
  const moduleRegistrySource = readFileSync(
    new URL(
      '../packages/sdkwork-agents-pc-core/src/composition/module-registry.ts',
      import.meta.url,
    ),
    'utf8',
  );

  assert.doesNotMatch(sidebarSource, /presentation/);
  assert.doesNotMatch(layoutSource, /agents-pc-presentation|PresentationView/);
  assert.equal(packageManifest.dependencies['@sdkwork/agents-pc-presentation'], undefined);
  assert.equal(componentSpec.contracts.requiredPorts.includes('agents.presentation.view'), false);
  assert.doesNotMatch(moduleRegistrySource, /agents-pc-presentation|presentation:/);
});

test('loads Assets through the composed assets SDK service', () => {
  const assetsServiceSource = readFileSync(
    new URL(
      '../packages/sdkwork-agents-pc-assets/src/services/AssetsService.ts',
      import.meta.url,
    ),
    'utf8',
  );

  assert.match(assetsServiceSource, /getAssetsAppSdkClientWithSession/);
  assert.match(assetsServiceSource, /\.assets\.list/);
  assert.match(assetsServiceSource, /agentsDriveUploadService\.resolvePreviewUrl/);
  assert.doesNotMatch(assetsServiceSource, /new URL\(|import\.meta\.url/);
  assert.doesNotMatch(assetsServiceSource, /MOCK_|picsum|unsplash|mixkit/i);
});

test('accepts only registered workbench tab events', () => {
  for (const tab of WORKBENCH_TABS) {
    assert.equal(isWorkbenchTab(tab), true);
  }

  assert.equal(isWorkbenchTab('settings'), false);
  assert.equal(isWorkbenchTab(undefined), false);
});

test('lets a router host own sidebar tab navigation', async () => {
  const {
    configureAgentsWorkbenchNavigation,
    navigateWorkbenchTab,
    resolveWorkbenchTabFromLocation,
  } = await import('../src/workbench/navigation');

  // Unconfigured: the standalone client keeps tabs in component state.
  configureAgentsWorkbenchNavigation(null);
  assert.equal(resolveWorkbenchTabFromLocation(), DEFAULT_WORKBENCH_TAB);
  assert.equal(navigateWorkbenchTab('creative'), false);

  const navigated: string[] = [];
  configureAgentsWorkbenchNavigation({
    resolveLocation: () => ({ tab: 'assets' }),
    navigateToTab: (tab) => navigated.push(tab),
  });
  try {
    // The host's URL decides which tab renders...
    assert.equal(resolveWorkbenchTabFromLocation(), 'assets');
    // ...and the host router receives every rail activation.
    assert.equal(navigateWorkbenchTab('canvas'), true);
    assert.deepEqual(navigated, ['canvas']);
  } finally {
    configureAgentsWorkbenchNavigation(null);
  }
});

test('falls back to the default tab when the host URL addresses no surface', async () => {
  const {
    configureAgentsWorkbenchNavigation,
    resolveWorkbenchTabFromLocation,
  } = await import('../src/workbench/navigation');

  configureAgentsWorkbenchNavigation({
    // A host resolver can return anything; an unrecognized value must not
    // select an unknown tab or crash the workbench.
    resolveLocation: () => 'not-a-tab',
  });
  try {
    assert.equal(resolveWorkbenchTabFromLocation(), DEFAULT_WORKBENCH_TAB);
  } finally {
    configureAgentsWorkbenchNavigation(null);
  }
});

test('gives the membership page its own deep-linkable path', async () => {
  const historySource = readFileSync(
    new URL('../src/bootstrap/workbenchHistory.ts', import.meta.url),
    'utf8',
  );
  const navigationSource = readFileSync(
    new URL('../src/workbench/navigation.ts', import.meta.url),
    'utf8',
  );

  // The standalone history port declares the canonical path and keeps it out of
  // the tab table, so Back returns to the tab that was open before `Go Pro`.
  assert.match(historySource, /export const AGENTS_MEMBERSHIP_PATH = '\/membership';/);
  assert.match(historySource, /resolveMembershipFromLocation: \(\) => isMembershipPathname/);
  assert.match(historySource, /navigateToMembership: openMembershipSurface/);
  // An unknown path is normalized to the default tab; a deep link to the
  // membership path must not be rewritten on boot.
  assert.match(
    historySource,
    /!isMembershipPathname\(window\.location\.pathname\)[\s\S]*?!resolveTabFromPathname/,
  );
  assert.match(navigationSource, /resolveMembershipFromLocation\?: \(\) => boolean;/);
  assert.match(navigationSource, /navigateToMembership\?: \(\) => void;/);
});

test('lets a router host own membership navigation', async () => {
  const {
    configureAgentsWorkbenchNavigation,
    navigateWorkbenchMembership,
    resolveWorkbenchMembershipFromUrl,
  } = await import('../src/workbench/navigation');

  // Unconfigured: no URL identity, so the workbench keeps the in-memory surface.
  configureAgentsWorkbenchNavigation(null);
  assert.equal(resolveWorkbenchMembershipFromUrl(), false);
  assert.equal(navigateWorkbenchMembership(), false);

  const pushed: string[] = [];
  configureAgentsWorkbenchNavigation({
    resolveMembershipFromLocation: () => true,
    navigateToMembership: () => pushed.push('/membership'),
  });
  try {
    assert.equal(resolveWorkbenchMembershipFromUrl(), true);
    assert.equal(navigateWorkbenchMembership(), true);
    assert.deepEqual(pushed, ['/membership']);
  } finally {
    configureAgentsWorkbenchNavigation(null);
  }

  // A port that only maps tabs must not claim the membership path.
  configureAgentsWorkbenchNavigation({ navigateToTab: () => undefined });
  try {
    assert.equal(resolveWorkbenchMembershipFromUrl(), false);
    assert.equal(navigateWorkbenchMembership(), false);
  } finally {
    configureAgentsWorkbenchNavigation(null);
  }
});

test('resolves a host-URL creation sub-surface into the 生成 tab plus its mode', async () => {
  const {
    configureAgentsWorkbenchNavigation,
    resolveWorkbenchLocationFromUrl,
  } = await import('../src/workbench/navigation');

  try {
    // `/playground/image` / `/playground/video` / `/playground/music` resolve to
    // the 生成 tab and pin the composer mode.
    for (const creationMode of ['image', 'video', 'music']) {
      configureAgentsWorkbenchNavigation({
        resolveLocation: () => ({ tab: 'creative', creationMode }),
      });
      assert.deepEqual(resolveWorkbenchLocationFromUrl(), { tab: 'creative', creationMode });
    }

    // The plain 生成 path carries no mode, so the composer keeps its default.
    configureAgentsWorkbenchNavigation({ resolveLocation: () => ({ tab: 'creative' }) });
    assert.deepEqual(resolveWorkbenchLocationFromUrl(), { tab: 'creative' });

    // A creation mode is meaningless on the other tabs and is dropped rather
    // than leaking into a surface that cannot render it.
    configureAgentsWorkbenchNavigation({
      resolveLocation: () => ({ tab: 'assets', creationMode: 'video' }),
    });
    assert.deepEqual(resolveWorkbenchLocationFromUrl(), { tab: 'assets' });

    // The host may still return a bare tab from the project surface.
    configureAgentsWorkbenchNavigation({ resolveLocation: () => 'inspiration' });
    assert.deepEqual(resolveWorkbenchLocationFromUrl(), { tab: 'inspiration' });

    // The legacy tab-only resolver keeps working.
    configureAgentsWorkbenchNavigation({ resolveTabFromLocation: () => 'canvas' });
    assert.deepEqual(resolveWorkbenchLocationFromUrl(), { tab: 'canvas' });
  } finally {
    configureAgentsWorkbenchNavigation(null);
  }

  // Unconfigured again: back to the default tab, no stale mode.
  assert.deepEqual(resolveWorkbenchLocationFromUrl(), { tab: DEFAULT_WORKBENCH_TAB });
});

test('keeps Reveal history disabled inside the embedded srcDoc preview', () => {
  const presentationHtmlSource = readFileSync(
    new URL(
      '../packages/sdkwork-agents-pc-presentation/src/utils/pptUtils.ts',
      import.meta.url,
    ),
    'utf8',
  );

  assert.match(
    presentationHtmlSource,
    /hash: window\.location\.protocol !== 'about:'/,
  );
});
