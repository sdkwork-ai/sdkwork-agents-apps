import { type SdkworkAgentsMpSkillsAppClient } from "@sdkwork/agents-mp-core/sdk";

import type {
  AgentsMpSkillCard,
  AgentsMpSkillCategory,
  AgentsMpSkillPage,
  AgentsMpSkillRequest,
} from "../types";

/**
 * Skill marketplace orchestration for the Agents mini program.
 *
 * The skills App SDK client is injected by the composition root
 * (`src/bootstrap/services.ts`); this service reads the marketplace listing and
 * category registry and maps the records to the shared view model. The surface is
 * read-only — browsing a skill never installs it
 * (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` sections 5 and 8).
 */

const DEFAULT_PAGE_SIZE = 20;

/** Raw record shapes; kept structural because the transport DTO is generator-owned. */
export interface AgentsMpRawSkillCategoryRecord {
  readonly code?: string;
  readonly name?: string;
}

export interface AgentsMpRawSkillRecord {
  readonly id?: string;
  readonly skillKey?: string;
  readonly name?: string;
  readonly summary?: string | null;
  readonly description?: string | null;
  readonly categories?: readonly string[];
  readonly tags?: readonly string[];
  /** Int64 wire value serialized as a decimal string. */
  readonly installCount?: string;
  readonly version?: string;
}

export function mapAgentsMpSkillCategory(
  record: AgentsMpRawSkillCategoryRecord | null | undefined,
): AgentsMpSkillCategory | null {
  if (!record || typeof record.code !== "string" || record.code.length === 0) {
    return null;
  }
  return {
    code: record.code,
    name: typeof record.name === "string" && record.name.length > 0 ? record.name : record.code,
  };
}

export function mapAgentsMpSkillCard(
  record: AgentsMpRawSkillRecord | null | undefined,
): AgentsMpSkillCard | null {
  if (!record || typeof record.id !== "string" || record.id.length === 0) {
    return null;
  }
  const skillKey =
    typeof record.skillKey === "string" && record.skillKey.length > 0 ? record.skillKey : record.id;
  const summary =
    (typeof record.summary === "string" && record.summary) ||
    (typeof record.description === "string" && record.description) ||
    "";
  const installCount = Number.parseInt(record.installCount ?? "", 10);
  return {
    id: record.id,
    skillKey,
    name: typeof record.name === "string" && record.name.length > 0 ? record.name : skillKey,
    summary,
    ...(typeof record.description === "string" && record.description.length > 0
      ? { description: record.description }
      : {}),
    categories: record.categories ?? [],
    tags: record.tags ?? [],
    ...(Number.isFinite(installCount) ? { installCount } : {}),
    ...(typeof record.version === "string" && record.version.length > 0
      ? { version: record.version }
      : {}),
  };
}

export function filterAgentsMpSkills(
  skills: readonly AgentsMpSkillCard[],
  query: string,
): AgentsMpSkillCard[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) {
    return [...skills];
  }
  return skills.filter((skill) =>
    [skill.name, skill.summary, skill.description ?? "", ...skill.categories, ...skill.tags]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
}

export interface AgentsMpSkillService {
  /** `unavailable` means the skills app SDK transport is not composed. */
  readonly availability: "available" | "unavailable";
  listCategories(): Promise<readonly AgentsMpSkillCategory[]>;
  list(request?: AgentsMpSkillRequest): Promise<AgentsMpSkillPage>;
}

const UNAVAILABLE_MESSAGE =
  "Skill marketplace transport is not composed for this client root.";

export function createUnavailableAgentsMpSkillService(): AgentsMpSkillService {
  return {
    availability: "unavailable",
    async listCategories() {
      return [];
    },
    async list() {
      throw new Error(UNAVAILABLE_MESSAGE);
    },
  };
}

export function createAgentsMpSkillService(
  client: SdkworkAgentsMpSkillsAppClient,
): AgentsMpSkillService {
  return {
    availability: "available",

    async listCategories() {
      const response = await client.skills.skillCategories.list({
        pageSize: 100,
        categoryType: "skill_market",
      });
      return (response.items as AgentsMpRawSkillCategoryRecord[])
        .map(mapAgentsMpSkillCategory)
        .filter((category): category is AgentsMpSkillCategory => category !== null);
    },

    async list(request = {}) {
      const response = await client.skills.marketplace.list({
        pageSize: request.pageSize ?? DEFAULT_PAGE_SIZE,
        ...(request.cursor ? { cursor: request.cursor } : {}),
        ...(request.query?.trim() ? { q: request.query.trim() } : {}),
        ...(request.categoryCode ? { categoryCode: request.categoryCode } : {}),
      });
      const items = (response.items as AgentsMpRawSkillRecord[])
        .map(mapAgentsMpSkillCard)
        .filter((skill): skill is AgentsMpSkillCard => skill !== null);
      const nextCursor = response.pageInfo?.nextCursor ?? undefined;
      return {
        items,
        ...(nextCursor ? { nextCursor } : {}),
        hasMore: response.pageInfo?.hasMore === true,
      };
    },
  };
}
