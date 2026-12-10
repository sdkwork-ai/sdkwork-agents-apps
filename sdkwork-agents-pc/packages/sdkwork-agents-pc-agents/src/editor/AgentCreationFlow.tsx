import type { ReactElement } from 'react';
import {
  AgentCreationFlow as SharedAgentCreationFlow,
  type AgentCreationFlowProps as SharedAgentCreationFlowProps,
} from '@sdkwork/agents-pc-agent-authoring/creation';

import { CONSOLE_AGENT_CREATION_SERVICES } from '../services/agentCreationServices';

/**
 * Console binding of the shared agent-creation flow.
 *
 * The implementation lives in `@sdkwork/agents-pc-agent-authoring/creation` so
 * the admin surface can mount the same form over the backend API. This wrapper
 * only supplies the app-api default, which keeps the historical
 * `services`-optional contract of `@sdkwork/agents-pc-agents` intact: hosts that
 * pass their own ports still override it.
 */
export type AgentCreationFlowProps = Omit<SharedAgentCreationFlowProps, 'services'> & {
  /** Persistence ports; defaults to the console's app-api binding. */
  services?: SharedAgentCreationFlowProps['services'];
};

export function AgentCreationFlow({ services, ...props }: AgentCreationFlowProps): ReactElement {
  return (
    <SharedAgentCreationFlow
      {...props}
      services={services ? { ...CONSOLE_AGENT_CREATION_SERVICES, ...services } : CONSOLE_AGENT_CREATION_SERVICES}
    />
  );
}
