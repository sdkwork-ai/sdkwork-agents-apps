import type { AgentConfig } from '../services/AgentService';
import { t } from '../copy/mobileAgentTexts';

export const DEFAULT_AGENT_CONFIG = {
  debugMode: true,
  jsonMode: false,
  knowledgeBaseIds: [],
  memoryEnabled: true,
  model: 'gpt-4',
  skillIds: [],
  // Resolved lazily: the module is imported before the host injects the locale,
  // so a plain array would freeze the boot language into the default content.
  get suggestedPrompts(): string[] {
    return [t('agents.mobile.defaults.prompt1'), t('agents.mobile.defaults.prompt2')];
  },
  temperature: 0.7,
  toolIds: [],
  voiceIds: ['voice-1'],
  get welcomeMessage(): string {
    return t('agents.mobile.defaults.welcome');
  },
} satisfies Pick<
  AgentConfig,
  | 'debugMode'
  | 'jsonMode'
  | 'knowledgeBaseIds'
  | 'memoryEnabled'
  | 'model'
  | 'skillIds'
  | 'suggestedPrompts'
  | 'temperature'
  | 'toolIds'
  | 'voiceIds'
  | 'welcomeMessage'
>;
