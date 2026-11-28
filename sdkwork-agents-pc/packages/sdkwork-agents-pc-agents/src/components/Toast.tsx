/**
 * Shared toast sink.
 *
 * Owned by `@sdkwork/agents-pc-commons` as a domain-neutral overlay primitive:
 * chat tool cards, the agent authoring flow and admin dialogs must render one
 * stack, and no feature package may own it for the others. Keeping this module
 * preserves the app package's historical import path.
 */
export { ToastContainer, toast } from '@sdkwork/agents-pc-commons';
