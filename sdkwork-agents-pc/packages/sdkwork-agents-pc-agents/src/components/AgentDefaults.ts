import type { AgentConfig } from '../services/AgentService';
import { t } from '../i18n';

/**
 * Seed configuration of a new agent.
 *
 * The two pieces of user-visible copy (`suggestedPrompts`, `welcomeMessage`)
 * are accessors on purpose: they resolve through the host-projected language
 * when read, so importing this module never freezes one locale into the draft
 * a later render shows.
 */
export const DEFAULT_AGENT_CONFIG = {
  debugMode: true,
  jsonMode: false,
  knowledgeBaseIds: [],
  memoryEnabled: true,
  model: 'gpt-4',
  skillIds: [],
  get suggestedPrompts(): string[] {
    return [
      t('agents.editor.defaults.suggestedPrompt.whatCanYouDo'),
      t('agents.editor.defaults.suggestedPrompt.tellJoke'),
    ];
  },
  temperature: 0.7,
  toolIds: [],
  mcpServerKeys: [],
  voiceIds: ['voice-1'],
  get welcomeMessage(): string {
    return t('agents.editor.defaults.welcomeMessage');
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
  | 'mcpServerKeys'
  | 'voiceIds'
  | 'welcomeMessage'
>;
