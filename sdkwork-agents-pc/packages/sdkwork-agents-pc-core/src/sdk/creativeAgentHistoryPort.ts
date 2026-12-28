/**
 * Host port for cross-device Creative "Agent ??" conversation history.
 *
 * Agent Mode submits run through the managed Agents conversation runtime, so
 * the durable transcript already lives on the Agents backend. This port lets a
 * host expose the sessions tagged by the Creative page and their persisted
 * turns without the creative service knowing the host SDK wiring. Hosts
 * without a configured port keep the local account-scoped agent-turn store.
 */
import type { AgentGenerationArtifact } from './agentGenerationPort';

/** Source attribution stamped onto managed agent sessions created by Creative. */
export const CREATIVE_AGENT_SESSION_SOURCE_MODULE = 'sdkwork-agents-pc-creative';
export const CREATIVE_AGENT_SESSION_SOURCE_KIND = 'creative_conversation';

/** Reserved managed conversation agent id used by Creative Agent Mode. */
export const CREATIVE_AGENT_HISTORY_AGENT_ID = 'agent.chat.default';

export interface CreativeAgentSessionSourceContext {
  module: string;
  kind: string;
  id: string;
}

/** Builds the source attribution for one creative conversation, if any. */
export function creativeAgentSessionSource(
  conversationId: string | undefined,
): CreativeAgentSessionSourceContext | undefined {
  const id = conversationId?.trim();
  if (!id) return undefined;
  return {
    module: CREATIVE_AGENT_SESSION_SOURCE_MODULE,
    kind: CREATIVE_AGENT_SESSION_SOURCE_KIND,
    id,
  };
}

export interface CreativeAgentHistorySession {
  sessionId: string;
  conversationId: string;
  title?: string;
  updatedAt?: string;
}

export interface CreativeAgentHistoryTurn {
  prompt: string;
  createdAt: string;
  text?: string;
  modelInfo?: string;
  artifacts: readonly AgentGenerationArtifact[];
}

export interface CreativeAgentHistoryPort {
  listSessions(): Promise<CreativeAgentHistorySession[]>;
  loadTurns(sessionId: string): Promise<CreativeAgentHistoryTurn[]>;
}

let creativeAgentHistoryPort: CreativeAgentHistoryPort | null = null;

/** Installs (or clears, with `null`) the host Creative Agent history port. */
export function configureCreativeAgentHistoryPort(
  port: CreativeAgentHistoryPort | null,
): void {
  creativeAgentHistoryPort = port;
}

export function getCreativeAgentHistoryPort(): CreativeAgentHistoryPort | null {
  return creativeAgentHistoryPort;
}

/** Test helper: forget the configured Creative Agent history port. */
export function resetCreativeAgentHistoryPort(): void {
  creativeAgentHistoryPort = null;
}
