import { type SdkworkAgentsAppClient } from "@sdkwork/agents-mp-core/sdk";

import type {
  AgentsMpExpertCard,
  AgentsMpExpertDetail,
  AgentsMpExpertDivision,
  AgentsMpExpertPage,
  AgentsMpExpertRequest,
} from "../types";

/**
 * Expert catalog orchestration for the Agents mini program.
 *
 * The Agents App SDK client is injected by the composition root
 * (`src/bootstrap/services.ts`); this service reads the expert read contract
 * (`ai.experts.divisions.list`, `ai.experts.list`, `ai.experts.retrieve`) and
 * maps the records to the shared view model
 * (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` sections 5 and 8).
 */

const DEFAULT_PAGE_SIZE = 20;

/**
 * Device storage key carrying the expert the user chose to chat with.
 *
 * The conversation surface is a tab page, so its address cannot carry a query
 * parameter; the expert page writes this key and switches to the conversation
 * tab, which consumes and clears it.
 */
export const AGENTS_MP_EXPERT_CONVERSATION_AGENT_STORAGE_KEY =
  "sdkwork-agents-mp:expert-conversation-agent:v1" as const;

/** Raw record shapes; kept structural because the transport DTO is generator-owned. */
export interface AgentsMpRawExpertDivisionRecord {
  readonly code?: string;
  readonly name?: string;
  readonly nameEn?: string;
  readonly expertCount?: number;
}

export interface AgentsMpRawExpertRecord {
  readonly slug?: string;
  readonly agentId?: string;
  readonly name?: string;
  readonly nameEn?: string;
  readonly description?: string;
  readonly descriptionEn?: string;
  readonly emoji?: string;
  readonly divisionCode?: string;
  readonly tags?: readonly string[];
  readonly persona?: string;
}

export function mapAgentsMpExpertDivision(
  record: AgentsMpRawExpertDivisionRecord | null | undefined,
): AgentsMpExpertDivision | null {
  if (!record || typeof record.code !== "string" || record.code.length === 0) {
    return null;
  }
  return {
    code: record.code,
    name: typeof record.name === "string" && record.name.length > 0 ? record.name : record.code,
    nameEn:
      typeof record.nameEn === "string" && record.nameEn.length > 0 ? record.nameEn : record.code,
    expertCount: typeof record.expertCount === "number" ? record.expertCount : 0,
  };
}

export function mapAgentsMpExpertCard(
  record: AgentsMpRawExpertRecord | null | undefined,
): AgentsMpExpertCard | null {
  if (!record || typeof record.slug !== "string" || record.slug.length === 0) {
    return null;
  }
  if (typeof record.agentId !== "string" || record.agentId.length === 0) {
    return null;
  }
  return {
    slug: record.slug,
    agentId: record.agentId,
    name: typeof record.name === "string" ? record.name : record.slug,
    nameEn: typeof record.nameEn === "string" ? record.nameEn : "",
    description: typeof record.description === "string" ? record.description : "",
    descriptionEn: typeof record.descriptionEn === "string" ? record.descriptionEn : "",
    emoji: typeof record.emoji === "string" ? record.emoji : "",
    divisionCode: typeof record.divisionCode === "string" ? record.divisionCode : "",
    tags: record.tags ?? [],
  };
}

export function mapAgentsMpExpertDetail(
  record: AgentsMpRawExpertRecord | null | undefined,
): AgentsMpExpertDetail | null {
  const card = mapAgentsMpExpertCard(record);
  if (!card || !record) {
    return null;
  }
  return { ...card, persona: typeof record.persona === "string" ? record.persona : "" };
}

export function filterAgentsMpExperts(
  experts: readonly AgentsMpExpertCard[],
  query: string,
): AgentsMpExpertCard[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) {
    return [...experts];
  }
  return experts.filter((expert) =>
    [expert.name, expert.nameEn, expert.description, expert.descriptionEn, ...expert.tags]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
}

export interface AgentsMpExpertService {
  /** `unavailable` means the Agents app SDK transport is not composed. */
  readonly availability: "available" | "unavailable";
  listDivisions(): Promise<readonly AgentsMpExpertDivision[]>;
  list(request?: AgentsMpExpertRequest): Promise<AgentsMpExpertPage>;
  retrieve(slug: string): Promise<AgentsMpExpertDetail>;
}

const UNAVAILABLE_MESSAGE = "Expert catalog transport is not composed for this client root.";

export function createUnavailableAgentsMpExpertService(): AgentsMpExpertService {
  return {
    availability: "unavailable",
    async listDivisions() {
      return [];
    },
    async list() {
      throw new Error(UNAVAILABLE_MESSAGE);
    },
    async retrieve() {
      throw new Error(UNAVAILABLE_MESSAGE);
    },
  };
}

export function createAgentsMpExpertService(
  client: SdkworkAgentsAppClient,
): AgentsMpExpertService {
  return {
    availability: "available",

    async listDivisions() {
      const response = await client.ai.experts.divisions.list({ pageSize: 100 });
      return (response.items as AgentsMpRawExpertDivisionRecord[])
        .map(mapAgentsMpExpertDivision)
        .filter((division): division is AgentsMpExpertDivision => division !== null);
    },

    async list(request = {}) {
      const page = request.cursor ? Math.max(1, Number.parseInt(request.cursor, 10) || 1) : 1;
      const response = await client.ai.experts.list({
        page,
        pageSize: request.pageSize ?? DEFAULT_PAGE_SIZE,
        ...(request.query?.trim() ? { q: request.query.trim() } : {}),
        ...(request.divisionCode ? { division: request.divisionCode } : {}),
      });
      const totalPages = response.pageInfo?.totalPages ?? page;
      const hasMore = page < totalPages;
      const items = (response.items as AgentsMpRawExpertRecord[])
        .map(mapAgentsMpExpertCard)
        .filter((expert): expert is AgentsMpExpertCard => expert !== null);
      return {
        items,
        ...(hasMore ? { nextCursor: String(page + 1) } : {}),
        hasMore,
      };
    },

    async retrieve(slug) {
      const record = await client.ai.experts.retrieve(slug);
      const detail = mapAgentsMpExpertDetail(record as AgentsMpRawExpertRecord);
      if (!detail) {
        throw new Error("Expert retrieve did not return a usable expert record.");
      }
      return detail;
    },
  };
}
