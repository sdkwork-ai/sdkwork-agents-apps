import { ThemeProvider } from '@sdkwork/agents-pc-commons';

import { resolveAgentsPcThemeMode } from './settings/agentsSettings';
import { AuthGate } from './AuthGate';
import { AgentsWorkbench } from './workbench';

export default function App() {
  // The provider wraps the whole application, not just the signed-in workbench:
  // the auth routes carry `dark:` utilities too, and a user who chose dark must
  // not get a light sign-in surface or a light flash after a session expires
  // (`THEME_DARKMODE_SPEC.md` sections 3.1 and 3.3).
  return (
    <ThemeProvider initialTheme={resolveAgentsPcThemeMode()}>
      <AuthGate>
        <AgentsWorkbench viewportMode="fixed" />
      </AuthGate>
    </ThemeProvider>
  );
}
