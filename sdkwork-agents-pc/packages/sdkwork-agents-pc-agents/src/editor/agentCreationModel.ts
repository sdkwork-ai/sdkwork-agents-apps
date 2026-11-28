/**
 * Re-export of the shared authoring model.
 *
 * The draft, base config, service ports and builders moved to
 * `@sdkwork/agents-pc-agent-authoring` so the admin surface can author an agent
 * without importing an app-surface package. This module keeps the app package's
 * historical import path working.
 */
export * from '@sdkwork/agents-pc-agent-authoring';
