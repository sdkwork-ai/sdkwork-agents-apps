import {
  translateAgentsPcCoreMessage,
  type AgentsPcCoreI18nLocale,
  type AgentsPcCoreMessageTable,
} from "./runtime";

import { agentsPcCoreAgentRuntimeEnUs } from "./en-US/agents/core/agentRuntime";
import { agentsPcCoreCreationTypesEnUs } from "./en-US/agents/core/creationTypes";
import { agentsPcCoreAgentRuntimeZhCn } from "./zh-CN/agents/core/agentRuntime";
import { agentsPcCoreCreationTypesZhCn } from "./zh-CN/agents/core/creationTypes";

/**
 * Copy table of the shared core enums and runtime catalogs.
 *
 * The creation taxonomy and the local-engine catalog are exported as module
 * constants, so their presentation fields resolve lazily through this table at
 * access time. Language comes from the host projection
 * (`document.documentElement.lang`) via `translateAgentsPcText`, which keeps one
 * language source for every package and never freezes a locale at import time.
 */
export const AGENTS_PC_CORE_MESSAGES: Readonly<
  Record<AgentsPcCoreI18nLocale, AgentsPcCoreMessageTable>
> = {
  "zh-CN": {
    ...agentsPcCoreCreationTypesZhCn,
    ...agentsPcCoreAgentRuntimeZhCn,
  },
  "en-US": {
    ...agentsPcCoreCreationTypesEnUs,
    ...agentsPcCoreAgentRuntimeEnUs,
  },
};

/** Resolves one `agents.core.*` key for the host-projected locale. */
export function translateAgentsPcCoreText(
  key: string,
  params?: Readonly<Record<string, string | number>>,
): string {
  return translateAgentsPcCoreMessage(AGENTS_PC_CORE_MESSAGES, key, params);
}
