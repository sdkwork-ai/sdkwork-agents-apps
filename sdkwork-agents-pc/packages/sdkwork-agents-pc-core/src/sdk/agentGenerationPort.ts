/**
 * Host port for the Creative "Agent 模式" submit.
 *
 * Agent mode is not a media modality: a host-owned agent runtime plans the
 * work and calls media tools, so the host — not the generations command
 * plane — owns it. `@sdkwork/agents-pc-core` keeps only the port shape and
 * the configured runner; the host (the Cloud Router portal, for example)
 * injects the real runtime through `configureAgentGenerationPort`.
 *
 * When no runner is configured the creative service keeps its previous
 * assisted-image behaviour, so a host without an agent runtime does not
 * silently lose the submit.
 */

/** Media family of one artifact an agent turn produced. */
export type AgentGenerationMediaKind = 'image' | 'video' | 'audio';

/** One renderable result of an agent turn. */
export interface AgentGenerationArtifact {
  kind: AgentGenerationMediaKind;
  url: string;
  /** Generations record id behind the artifact, when the host knows it. */
  generationId?: string;
  /** Generations result id behind the artifact, when the host knows it. */
  resultId?: string;
  /** Asset-catalog identity once the result is saved, when the host knows it. */
  assetId?: string;
}

/** The agent-mode submit handed to the host runner. */
export interface AgentGenerationRequest {
  prompt: string;
  /** Conversation grouping key of the active creative session. */
  conversationId?: string;
  /**
   * Composer snapshot of the agent submit: the orchestration model
   * (`agentLlmModel`), the media models the agent may call
   * (`agentImageModels` / `agentVideoModels`), and the render knobs.
   */
  settings: Record<string, unknown>;
}

/**
 * Progress an agent turn reports. Every field is optional: a host may only
 * report text deltas, only artifacts, or both as the runtime streams.
 */
export interface AgentGenerationUpdate {
  stage?: 'thinking' | 'loading' | 'completed' | 'failed';
  stageLabel?: string;
  progress?: number;
  text?: string;
  modelInfo?: string;
  errorText?: string;
  /** Ordered artifacts produced so far (replaces the previously reported list). */
  artifacts?: readonly AgentGenerationArtifact[];
}

export interface AgentGenerationResult extends AgentGenerationUpdate {
  /** Final ordered artifacts of the turn (empty when the agent produced none). */
  artifacts: readonly AgentGenerationArtifact[];
}

/** Host runner of one agent-mode submit. */
export type AgentGenerationRunner = (
  request: AgentGenerationRequest,
  onUpdate: (update: AgentGenerationUpdate) => void,
) => Promise<AgentGenerationResult>;

let agentGenerationRunner: AgentGenerationRunner | null = null;

/** Installs (or clears, with `null`) the host agent runner. */
export function configureAgentGenerationPort(runner: AgentGenerationRunner | null): void {
  agentGenerationRunner = runner;
}

export function getAgentGenerationPort(): AgentGenerationRunner | null {
  return agentGenerationRunner;
}

/** Test helper: forget the configured runner. */
export function resetAgentGenerationPort(): void {
  agentGenerationRunner = null;
}
