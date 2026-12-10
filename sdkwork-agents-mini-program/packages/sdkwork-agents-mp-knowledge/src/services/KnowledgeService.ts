import { type SdkworkAgentsMpKnowledgebaseAppClient } from "@sdkwork/agents-mp-core/sdk";

import type {
  AgentsMpKnowledgeItem,
  AgentsMpKnowledgePage,
  AgentsMpKnowledgeRequest,
} from "../types";

/**
 * Knowledge market orchestration for the Agents mini program.
 *
 * The knowledgebase App SDK client is injected by the composition root
 * (`src/bootstrap/services.ts`); this service maps generator-owned records to
 * the shared view model and owns the subscribe/unsubscribe command. It never
 * constructs transport and never fabricates listings
 * (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` sections 5 and 8).
 */

const DEFAULT_PAGE_SIZE = 20;

/**
 * Raw listing shape of `knowledge.market.listings.list`; kept structural because
 * the transport DTO is generator-owned.
 */
export interface AgentsMpRawKnowledgeListing {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly author?: string;
  readonly tags?: readonly string[];
  readonly subscribersCount?: number;
  readonly documentsCount?: number;
  readonly isSubscribed?: boolean;
}

export function mapAgentsMpKnowledgeItem(
  record: AgentsMpRawKnowledgeListing | null | undefined,
): AgentsMpKnowledgeItem | null {
  if (!record || typeof record !== "object") {
    return null;
  }
  if (typeof record.id !== "string" || record.id.length === 0) {
    return null;
  }
  return {
    id: record.id,
    title: typeof record.title === "string" && record.title.length > 0 ? record.title : record.id,
    description: typeof record.description === "string" ? record.description : "",
    ...(typeof record.author === "string" && record.author.length > 0
      ? { author: record.author }
      : {}),
    tags: record.tags ?? [],
    ...(typeof record.subscribersCount === "number"
      ? { subscriberCount: record.subscribersCount }
      : {}),
    ...(typeof record.documentsCount === "number"
      ? { documentCount: record.documentsCount }
      : {}),
    subscribed: record.isSubscribed === true,
  };
}

/**
 * Matches a listing against a free-text query.
 *
 * The knowledge market listing operation exposes no free-text parameter, so the
 * browse page matches its already-loaded items instead of sending a query the
 * authority cannot serve.
 */
export function filterAgentsMpKnowledgeItems(
  items: readonly AgentsMpKnowledgeItem[],
  query: string,
): AgentsMpKnowledgeItem[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) {
    return [...items];
  }
  return items.filter((item) =>
    [item.title, item.description, item.author ?? "", ...item.tags]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
}

/** Replaces one item's subscription flag without mutating the input list. */
export function applyAgentsMpKnowledgeSubscription(
  items: readonly AgentsMpKnowledgeItem[],
  listingId: string,
  subscribed: boolean,
): AgentsMpKnowledgeItem[] {
  return items.map((item) => (item.id === listingId ? { ...item, subscribed } : item));
}

export interface AgentsMpKnowledgeService {
  /** `unavailable` means the knowledgebase transport is not composed. */
  readonly availability: "available" | "unavailable";
  list(request?: AgentsMpKnowledgeRequest): Promise<AgentsMpKnowledgePage>;
  setSubscribed(listingId: string, subscribed: boolean): Promise<void>;
}

const UNAVAILABLE_MESSAGE =
  "Knowledge market transport is not composed for this client root.";

/**
 * Service used when the knowledgebase App SDK surface is not composed.
 *
 * Every read and write rejects and the browse page renders the localized
 * unavailable state; nothing is synthesized in its place.
 */
export function createUnavailableAgentsMpKnowledgeService(): AgentsMpKnowledgeService {
  return {
    availability: "unavailable",
    async list() {
      throw new Error(UNAVAILABLE_MESSAGE);
    },
    async setSubscribed() {
      throw new Error(UNAVAILABLE_MESSAGE);
    },
  };
}

export function createAgentsMpKnowledgeService(
  client: SdkworkAgentsMpKnowledgebaseAppClient,
): AgentsMpKnowledgeService {
  return {
    availability: "available",

    async list(request = {}) {
      const response = await client.knowledge.market.listings.list({
        pageSize: request.pageSize ?? DEFAULT_PAGE_SIZE,
        ...(request.cursor ? { cursor: request.cursor } : {}),
      });
      const items = (response.items as AgentsMpRawKnowledgeListing[])
        .map(mapAgentsMpKnowledgeItem)
        .filter((item): item is AgentsMpKnowledgeItem => item !== null);
      const nextCursor = response.pageInfo?.nextCursor ?? undefined;
      return {
        items,
        ...(nextCursor ? { nextCursor } : {}),
        hasMore: response.pageInfo?.hasMore === true,
      };
    },

    async setSubscribed(listingId, subscribed) {
      if (subscribed) {
        await client.knowledge.market.subscriptions.create({ listingId });
        return;
      }
      await client.knowledge.market.subscriptions.delete(listingId);
    },
  };
}
