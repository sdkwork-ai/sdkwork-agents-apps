/**
 * Managed Agents session history for Creative Agent Mode.
 *
 * Agent Mode turns already run through the managed Agents conversation
 * runtime and persist their user input, tool results and assistant output on
 * the backend. This port reads those sessions back across devices without
 * duplicating every row in a per-record request.
 */
import type { AgentGenerationArtifact } from '@sdkwork/agents-pc-core/sdk/agentGenerationPort';
import {
  CREATIVE_AGENT_HISTORY_AGENT_ID,
  CREATIVE_AGENT_SESSION_SOURCE_KIND,
  CREATIVE_AGENT_SESSION_SOURCE_MODULE,
  type CreativeAgentHistoryPort,
  type CreativeAgentHistorySession,
  type CreativeAgentHistoryTurn,
} from '@sdkwork/agents-pc-core/sdk/creativeAgentHistoryPort';
import {
  getAgentsAppSdkClientWithSession,
  type AgentSessionItemRecord,
  type AgentSessionRecord,
  type SdkworkAgentsAppClient,
} from '@sdkwork/agents-pc-core/sdk/agentsAppSdkClient';

import { extractDefaultAgentArtifacts } from './defaultAgentGenerationRunner';

const PAGE_SIZE = 100;
const MAX_SESSION_PAGES = 5;
const MAX_ITEM_PAGES = 10;
const COMPOSITION_CONTEXT_MARKER = '\n\n[Playground composition context]';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function stripCompositionContext(content: string | null | undefined): string {
  const text = content ?? '';
  const marker = text.indexOf(COMPOSITION_CONTEXT_MARKER);
  return (marker >= 0 ? text.slice(0, marker) : text).trim();
}

function sequenceKey(value: string | null | undefined): bigint {
  try {
    return BigInt(value ?? '0');
  } catch {
    return BigInt(0);
  }
}

function toolResultPayload(item: AgentSessionItemRecord): unknown {
  const result = item.toolResult;
  if (!isRecord(result)) return result;
  const content = result.content;
  return typeof content === 'string' ? content : result;
}

function appendArtifact(
  target: AgentGenerationArtifact[],
  addition: AgentGenerationArtifact,
): void {
  if (!addition.url) return;
  if (target.some((item) => item.kind === addition.kind && item.url === addition.url)) return;
  target.push(addition);
}

async function listAllSessionRecords(
  client: SdkworkAgentsAppClient,
): Promise<AgentSessionRecord[]> {
  const records: AgentSessionRecord[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_SESSION_PAGES; page += 1) {
    const response = await client.ai.agents.sessions.list(CREATIVE_AGENT_HISTORY_AGENT_ID, {
      pageSize: PAGE_SIZE,
      ...(cursor ? { cursor } : {}),
    });
    records.push(...response.items);
    const next = response.pageInfo?.nextCursor ?? undefined;
    if (!next) break;
    cursor = next;
  }
  return records;
}

async function listAllSessionItems(
  client: SdkworkAgentsAppClient,
  sessionId: string,
): Promise<AgentSessionItemRecord[]> {
  const items: AgentSessionItemRecord[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_ITEM_PAGES; page += 1) {
    const response = await client.ai.agents.sessionItems.list(
      CREATIVE_AGENT_HISTORY_AGENT_ID,
      sessionId,
      {
        pageSize: PAGE_SIZE,
        sort: 'sequence',
        ...(cursor ? { cursor } : {}),
      },
    );
    items.push(...response.items);
    const next = response.pageInfo?.nextCursor ?? undefined;
    if (!next) break;
    cursor = next;
  }
  items.sort((left, right) => {
    const leftKey = sequenceKey(left.sequence);
    const rightKey = sequenceKey(right.sequence);
    if (leftKey < rightKey) return -1;
    if (leftKey > rightKey) return 1;
    return left.itemId.localeCompare(right.itemId);
  });
  return items;
}

function itemsToTurns(items: readonly AgentSessionItemRecord[]): CreativeAgentHistoryTurn[] {
  const turns: CreativeAgentHistoryTurn[] = [];
  let current: {
    prompt: string;
    createdAt: string;
    text?: string;
    modelInfo?: string;
    artifacts: AgentGenerationArtifact[];
  } | null = null;
  const flush = () => {
    if (!current) return;
    if (current.prompt || current.artifacts.length > 0 || current.text) {
      turns.push({
        prompt: current.prompt,
        createdAt: current.createdAt,
        ...(current.text ? { text: current.text } : {}),
        ...(current.modelInfo ? { modelInfo: current.modelInfo } : {}),
        artifacts: current.artifacts,
      });
    }
    current = null;
  };

  for (const item of items) {
    if (item.kind === 'user_input') {
      flush();
      current = {
        prompt: stripCompositionContext(item.content),
        createdAt: item.createdAt,
        artifacts: [],
      };
      continue;
    }
    if (!current) continue;
    if (item.kind === 'tool_result') {
      const additions = extractDefaultAgentArtifacts(
        item.toolName ?? undefined,
        toolResultPayload(item),
      );
      for (const addition of additions) {
        appendArtifact(current.artifacts, addition);
      }
      continue;
    }
    if (item.kind === 'assistant_output') {
      current.text = item.content ?? current.text ?? '';
      if (item.modelId) current.modelInfo = item.modelId;
      flush();
    }
  }
  flush();
  return turns;
}

async function listCreativeSessions(): Promise<CreativeAgentHistorySession[]> {
  const client = getAgentsAppSdkClientWithSession();
  const records = await listAllSessionRecords(client);
  const sessions: CreativeAgentHistorySession[] = [];
  for (const record of records) {
    if (record.sourceModule !== CREATIVE_AGENT_SESSION_SOURCE_MODULE) continue;
    if (record.sourceContextKind !== CREATIVE_AGENT_SESSION_SOURCE_KIND) continue;
    const conversationId = record.sourceContextId?.trim();
    if (!record.sessionId || !conversationId) continue;
    sessions.push({
      sessionId: record.sessionId,
      conversationId,
      ...(record.title?.trim() ? { title: record.title.trim() } : {}),
      ...(record.updatedAt ? { updatedAt: record.updatedAt } : {}),
    });
  }
  sessions.sort((left, right) => (
    (right.updatedAt ?? '').localeCompare(left.updatedAt ?? '')
  ));
  return sessions;
}

async function loadCreativeTurns(sessionId: string): Promise<CreativeAgentHistoryTurn[]> {
  const client = getAgentsAppSdkClientWithSession();
  const items = await listAllSessionItems(client, sessionId);
  return itemsToTurns(items);
}

/** Creates the default managed-session history port used by both hosts. */
export function createDefaultAgentHistoryPort(): CreativeAgentHistoryPort {
  return {
    listSessions: listCreativeSessions,
    loadTurns: loadCreativeTurns,
  };
}
