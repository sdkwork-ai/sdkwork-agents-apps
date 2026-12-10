import type {
  KnowledgeSpace,
  SdkworkKnowledgebaseAppClient,
} from "@sdkwork/agents-pc-core/sdk/knowledgebaseAppSdkClient";
import {
  DEFAULT_LIST_PAGE_SIZE,
  extractCursorPageInfo,
  extractListItems,
} from "@sdkwork/agents-pc-core/sdk/pagination";

import type { KnowledgeBasesPage, KnowledgeSelectionAdapter } from "./knowledgeSelectionAdapter";
import type { KnowledgeBase } from "./KnowledgeSelectionService";

/**
 * Maps one App API knowledge space to the agent editor's selection model.
 *
 * The space id is the binding the Agents composition slot ultimately needs
 * (`kb.space.<spaceId>`), so it is preserved verbatim; market listings are not
 * spaces and must never be used as a slot target.
 */
function mapSpaceToKnowledgeBase(space: KnowledgeSpace): KnowledgeBase {
  return {
    id: space.id,
    name: space.name,
    description: space.description ?? "",
    type: "personal",
    documentCount: 0,
    count: 0,
  };
}

export function createKnowledgebaseSelectionAdapter(
  client: SdkworkKnowledgebaseAppClient,
): KnowledgeSelectionAdapter {
  return {
    async getBasesPage(params?: { cursor?: string; pageSize?: number }): Promise<KnowledgeBasesPage> {
      const response = await client.knowledge.spaces.list({
        cursor: params?.cursor,
        pageSize: params?.pageSize ?? DEFAULT_LIST_PAGE_SIZE,
      });
      const pageInfo = extractCursorPageInfo(response);
      const items = extractListItems(response).map((item) =>
        mapSpaceToKnowledgeBase(item as KnowledgeSpace),
      );
      return {
        items,
        hasMore: pageInfo.hasMore,
        nextCursor: pageInfo.nextPageToken,
      };
    },
  };
}
