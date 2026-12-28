/**
 * 发现 capability transport composition.
 *
 * The four discovery packages declare ports and never build SDK clients; this
 * root module is the single place that binds them to the owning App SDKs
 * (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` sections 1, 5 and 8). It is
 * loaded lazily with the 发现 surface so no discovery transport is constructed
 * for a workbench session that never opens the hub.
 */

import {
  configureConnectorCatalogPort,
  type ConnectorCatalogPort,
} from '@sdkwork/agents-pc-connector';
import {
  configureExpertCatalogPort,
  type ExpertCatalogPort,
} from '@sdkwork/agents-pc-expert';
import {
  configureKnowledgeCatalogPort,
  type KnowledgeCatalogPort,
} from '@sdkwork/agents-pc-knowledge';
import { configureSkillCatalogPort, type SkillCatalogPort } from '@sdkwork/agents-pc-skill';
import { getAgentsAppSdkClientWithSession } from '@sdkwork/agents-pc-core/sdk/agentsAppSdkClient';
import { getKnowledgebaseAppSdkClient } from '@sdkwork/agents-pc-core/sdk/knowledgebaseAppSdkClient';
import { getMcpAppSdkClient } from '@sdkwork/agents-pc-core/sdk/mcpAppSdkClient';
import { getSkillsAppSdkClient } from '@sdkwork/agents-pc-core/sdk/skillsAppSdkClient';
import type { KnowledgeCatalogItem } from '@sdkwork/agents-pc-knowledge';
import { configureAgentsPcKnowledgeLocale } from '@sdkwork/agents-pc-knowledge';
import { configureAgentsPcExpertLocale } from '@sdkwork/agents-pc-expert';
import { configureAgentsPcSkillLocale } from '@sdkwork/agents-pc-skill';
import { configureAgentsPcConnectorLocale } from '@sdkwork/agents-pc-connector';
import type { ExpertDivisionRecord, ExpertRecord } from '@sdkwork/agents-pc-core/sdk/agentsAppSdkClient';
import type {
  McpCatalogEntryRecord,
  McpServerCategoryRecord,
} from '@sdkwork/agents-pc-core/sdk/mcpAppSdkClient';
import type { SkillCategoryRecord, SkillRecord } from '@sdkwork/agents-pc-core/sdk/skillsAppSdkClient';
import { resolveAgentsInitialLocale } from '../i18n/runtime';

const DISCOVER_PAGE_SIZE = 24;

function normalizePageCursor(pageInfo: {
  nextCursor?: string | null;
  hasMore?: boolean;
}): string | undefined {
  return pageInfo.hasMore === false ? undefined : pageInfo.nextCursor ?? undefined;
}

function toKnowledgeItem(record: {
  id: string;
  title: string;
  description: string;
  author: string;
  tags: string[];
  subscribersCount: number;
  documentsCount: number;
  isSubscribed: boolean;
}): KnowledgeCatalogItem {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    ...(record.author ? { author: record.author } : {}),
    tags: record.tags ?? [],
    ...(typeof record.subscribersCount === 'number'
      ? { subscriberCount: record.subscribersCount }
      : {}),
    ...(typeof record.documentsCount === 'number'
      ? { documentCount: record.documentsCount }
      : {}),
    subscribed: Boolean(record.isSubscribed),
  };
}

function createKnowledgeCatalogPort(): KnowledgeCatalogPort {
  return {
    async list(request) {
      const response = await getKnowledgebaseAppSdkClient().knowledge.market.listings.list({
        pageSize: request.pageSize ?? DISCOVER_PAGE_SIZE,
        ...(request.cursor ? { cursor: request.cursor } : {}),
      });
      const query = request.query?.trim().toLowerCase() ?? '';
      const items = response.items.map(toKnowledgeItem).filter((item) => {
        if (!query) {
          return true;
        }
        return [item.title, item.description, item.author ?? '', ...item.tags]
          .join(' ')
          .toLowerCase()
          .includes(query);
      });
      const nextCursor = normalizePageCursor(response.pageInfo);
      return {
        items,
        ...(nextCursor ? { nextCursor } : {}),
        hasMore: Boolean(response.pageInfo.hasMore),
      };
    },
    async setSubscribed(listingId, subscribed) {
      const client = getKnowledgebaseAppSdkClient();
      if (subscribed) {
        await client.knowledge.market.subscriptions.create({ listingId });
      } else {
        await client.knowledge.market.subscriptions.delete(listingId);
      }
    },
  };
}

function createExpertCatalogPort(): ExpertCatalogPort {
  return {
    async listDivisions() {
      const response = await getAgentsAppSdkClientWithSession().ai.experts.divisions.list({
        pageSize: 100,
      });
      const records = response.items as ExpertDivisionRecord[];
      return records.map((record) => ({
        code: record.code,
        name: record.name,
        nameEn: record.nameEn,
        expertCount: record.expertCount,
      }));
    },
    async listExperts(request) {
      const page = request.cursor
        ? Math.max(1, Number.parseInt(request.cursor, 10) || 1)
        : 1;
      const response = await getAgentsAppSdkClientWithSession().ai.experts.list({
        page,
        pageSize: request.pageSize ?? DISCOVER_PAGE_SIZE,
        ...(request.query?.trim() ? { q: request.query.trim() } : {}),
        ...(request.divisionCode ? { division: request.divisionCode } : {}),
      });
      const totalPages = response.pageInfo.totalPages ?? page;
      const hasMore = page < totalPages;
      const records = response.items as ExpertRecord[];
      return {
        items: records.map((record) => ({
          slug: record.slug,
          agentId: record.agentId,
          name: record.name,
          nameEn: record.nameEn,
          description: record.description,
          descriptionEn: record.descriptionEn,
          emoji: record.emoji,
          divisionCode: record.divisionCode,
          tags: record.tags ?? [],
        })),
        ...(hasMore ? { nextCursor: String(page + 1) } : {}),
        hasMore,
      };
    },
    async retrieveExpert(slug) {
      const record = await getAgentsAppSdkClientWithSession().ai.experts.retrieve(slug);
      return {
        slug: record.slug,
        agentId: record.agentId,
        name: record.name,
        nameEn: record.nameEn,
        description: record.description,
        descriptionEn: record.descriptionEn,
        emoji: record.emoji,
        divisionCode: record.divisionCode,
        tags: record.tags ?? [],
        persona: record.persona,
      };
    },
  };
}

function toSkillCard(record: SkillRecord) {
  const installCount = Number.parseInt(record.installCount ?? '', 10);
  return {
    id: record.id,
    skillKey: record.skillKey,
    name: record.name,
    summary: record.summary ?? record.description ?? '',
    ...(record.description ? { description: record.description } : {}),
    categories: record.categories ?? [],
    tags: record.tags ?? [],
    ...(Number.isFinite(installCount) ? { installCount } : {}),
    ...(record.version ? { version: record.version } : {}),
  };
}

function createSkillCatalogPort(): SkillCatalogPort {
  return {
    async listCategories() {
      const response = await getSkillsAppSdkClient().skills.skillCategories.list({
        pageSize: 100,
        categoryType: 'skill_market',
      });
      return response.items.map((record: SkillCategoryRecord) => ({
        code: record.code,
        name: record.name,
      }));
    },
    async list(request) {
      const response = await getSkillsAppSdkClient().skills.marketplace.list({
        pageSize: request.pageSize ?? DISCOVER_PAGE_SIZE,
        ...(request.cursor ? { cursor: request.cursor } : {}),
        ...(request.query?.trim() ? { q: request.query.trim() } : {}),
        ...(request.categoryCode ? { categoryCode: request.categoryCode } : {}),
      });
      const nextCursor = normalizePageCursor(response.pageInfo);
      return {
        items: response.items.map(toSkillCard),
        ...(nextCursor ? { nextCursor } : {}),
        hasMore: Boolean(response.pageInfo.hasMore),
      };
    },
  };
}

function toConnectorCard(record: McpCatalogEntryRecord) {
  return {
    id: record.id,
    entryKey: record.entry_key,
    name: record.name,
    ...(record.vendor ? { vendor: record.vendor } : {}),
    ...(record.category_code ? { categoryCode: record.category_code } : {}),
    ...(record.category_name ? { categoryName: record.category_name } : {}),
    summary: record.summary ?? record.description ?? '',
    tags: record.tags ?? [],
    featured: Boolean(record.featured),
    ...(record.servers[0]?.transport ? { transport: record.servers[0].transport } : {}),
  };
}

function createConnectorCatalogPort(): ConnectorCatalogPort {
  return {
    async listCategories() {
      const response = await getMcpAppSdkClient().mcp.categories.list({ pageSize: 100 });
      return response.items.map((record: McpServerCategoryRecord) => ({
        code: record.category_code,
        name: record.name,
      }));
    },
    async list(request) {
      const response = await getMcpAppSdkClient().mcp.catalog.entries.list({
        pageSize: request.pageSize ?? DISCOVER_PAGE_SIZE,
        ...(request.cursor ? { cursor: request.cursor } : {}),
        ...(request.query?.trim() ? { q: request.query.trim() } : {}),
        ...(request.categoryCode ? { categoryCode: request.categoryCode } : {}),
      });
      const nextCursor = normalizePageCursor(response.pageInfo);
      return {
        items: response.items.map(toConnectorCard),
        ...(nextCursor ? { nextCursor } : {}),
        hasMore: Boolean(response.pageInfo.hasMore),
      };
    },
    async retrieve(entryKey) {
      const record = await getMcpAppSdkClient().mcp.catalog.entries.retrieve(entryKey);
      return {
        ...toConnectorCard(record),
        ...(record.description ? { description: record.description } : {}),
        ...(record.homepage ? { homepage: record.homepage } : {}),
        servers: record.servers.map((server) => ({
          serverKey: server.server_key,
          serverName: server.server_name,
          transport: server.transport,
          ...(server.url ? { url: server.url } : {}),
        })),
        promptCount: record.prompts.length,
      };
    },
  };
}

let initialized = false;

/** Binds the four discovery ports to their owning SDKs. Idempotent. */
export function initializeAgentsDiscoverRuntime(): void {
  if (initialized) {
    return;
  }
  initialized = true;
  const locale = resolveAgentsInitialLocale().toLowerCase().startsWith('en') ? 'en-US' : 'zh-CN';
  configureAgentsPcKnowledgeLocale(locale);
  configureAgentsPcExpertLocale(locale);
  configureAgentsPcSkillLocale(locale);
  configureAgentsPcConnectorLocale(locale);
  configureKnowledgeCatalogPort(createKnowledgeCatalogPort());
  configureExpertCatalogPort(createExpertCatalogPort());
  configureSkillCatalogPort(createSkillCatalogPort());
  configureConnectorCatalogPort(createConnectorCatalogPort());
}
