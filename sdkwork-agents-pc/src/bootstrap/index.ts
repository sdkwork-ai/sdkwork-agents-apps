import {
  initAgentsAppSdkClient,
  initDriveAppSdkClient,
  initVoiceAppSdkClient,
  isVoiceAppSdkConfigured,
} from '@sdkwork/agents-pc-core/sdk';
import { configureAgentGenerationPort } from '@sdkwork/agents-pc-core/sdk/agentGenerationPort';
import { configureCreativeAgentHistoryPort } from '@sdkwork/agents-pc-core/sdk/creativeAgentHistoryPort';
import {
  createDefaultAgentGenerationRunner,
  createDefaultAgentHistoryPort,
} from '@sdkwork/agents-pc-agents/services';
import type { SdkworkAppbasePcAuthRuntimeSdkClient } from '@sdkwork/auth-runtime-pc-react';

import { configureAgentsWorkbenchPorts } from '../workbench/ports';
import { initializeAgentsPcIamRuntime } from './iamRuntime';

let initialized = false;

export function bootstrapAgentsSdk(): void {
  if (initialized) {
    return;
  }

  const sdkClients: SdkworkAppbasePcAuthRuntimeSdkClient[] = [
    initAgentsAppSdkClient(),
    initDriveAppSdkClient(),
  ];
  if (isVoiceAppSdkConfigured()) {
    sdkClients.push(initVoiceAppSdkClient());
  }
  initializeAgentsPcIamRuntime(sdkClients);
  configureAgentsWorkbenchPorts();
  // Standalone app: Creative "Agent 模式" must run the managed conversation
  // runtime's tool loop instead of falling back to an assisted image command.
  configureAgentGenerationPort(createDefaultAgentGenerationRunner());
  configureCreativeAgentHistoryPort(createDefaultAgentHistoryPort());
  initialized = true;
}
