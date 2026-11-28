/**
 * Agent editor surface of the app package.
 *
 * The *creation* surface is owned by the surface-neutral
 * `@sdkwork/agents-pc-agent-authoring` package, because the admin surface mounts
 * the same form over the backend API. Hosts embedding only creation should
 * import `@sdkwork/agents-pc-agent-authoring/creation` directly; this entry
 * re-exports it (through `./creation`, which also binds the app-api transport
 * default) together with the conversation editor views.
 *
 * This entry stays for hosts that render creation *and* the editor in one
 * bundle: `pages/CreateAgentView` carries the prompt composer, the model picker
 * and their stylesheet, which a creation-only host must not pull in.
 */

export * from './creation';
export { CreateAgentView, AgentEditorView } from '../pages/CreateAgentView';
export type {
  CreateAgentCapability,
  CreateAgentViewProps,
  AgentEditorViewProps,
} from '../pages/CreateAgentView';
