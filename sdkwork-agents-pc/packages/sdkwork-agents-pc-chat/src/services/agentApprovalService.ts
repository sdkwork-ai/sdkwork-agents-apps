import {
  getAgentsAppSdkClientWithSession,
  type AgentInteractionRecord,
} from "@sdkwork/agents-pc-core/sdk/agentsAppSdkClient";

/** Stable client identity used when claiming an interaction for a decision. */
const APPROVAL_CLAIM_OWNER = "sdkwork-agents-pc";

/** One pending tool-approval interaction rendered by the chat surface. */
export interface PendingToolApproval {
  readonly interactionId: string;
  readonly toolId: string;
  readonly prompt: string;
  /** Record version required by the claim + approve commands. */
  readonly version: string;
}

/**
 * Reads the tool id recorded by the turn loop in the interaction request.
 *
 * The wire `request` field is a provider-neutral envelope owned by the kernel;
 * the turn loop stores the tool identity at its top level for this surface.
 */
function toolIdOf(interaction: AgentInteractionRecord): string {
  const request = (interaction.request ?? null) as { toolId?: unknown } | null;
  const toolId = request?.toolId;
  return typeof toolId === "string" && toolId.trim().length > 0 ? toolId : "tool";
}

/** Lists the pending tool-approval interactions of one session. */
export async function listPendingToolApprovals(
  agentId: string,
  sessionId: string,
): Promise<PendingToolApproval[]> {
  const client = getAgentsAppSdkClientWithSession();
  const response = await client.ai.agents.interactions.list(agentId, sessionId, {
    status: "pending",
  });
  // The generated transport widens page items to `unknown`; the durable record
  // shape is fixed by the app API, so narrow it once here.
  const items = (response.items ?? []) as AgentInteractionRecord[];
  return items
    .filter((interaction) => interaction.kind === "approval")
    .map((interaction) => ({
      interactionId: interaction.interactionId,
      toolId: toolIdOf(interaction),
      prompt: interaction.prompt,
      version: interaction.version,
    }));
}

/**
 * Claims the interaction and records the user's decision.
 *
 * Approval is single-use: the next turn consumes the grant for exactly one
 * execution of that tool, and the following call asks again.
 */
async function settleToolApproval(
  agentId: string,
  sessionId: string,
  approval: PendingToolApproval,
  approved: boolean,
): Promise<void> {
  const client = getAgentsAppSdkClientWithSession();
  const claim = await client.ai.agents.interactions.claim(
    agentId,
    sessionId,
    approval.interactionId,
    {
      claimOwner: APPROVAL_CLAIM_OWNER,
      expectedVersion: approval.version,
      requestedAt: new Date().toISOString(),
    },
  );
  await client.ai.agents.interactions.approve(agentId, sessionId, approval.interactionId, {
    approved,
    claimToken: claim.claimToken,
    fencingToken: claim.fencingToken,
    expectedVersion: claim.interaction.version,
    requestedAt: new Date().toISOString(),
  });
}

/** Approves one pending tool call. */
export async function approveToolApproval(
  agentId: string,
  sessionId: string,
  approval: PendingToolApproval,
): Promise<void> {
  await settleToolApproval(agentId, sessionId, approval, true);
}

/** Denies one pending tool call. */
export async function denyToolApproval(
  agentId: string,
  sessionId: string,
  approval: PendingToolApproval,
): Promise<void> {
  await settleToolApproval(agentId, sessionId, approval, false);
}
