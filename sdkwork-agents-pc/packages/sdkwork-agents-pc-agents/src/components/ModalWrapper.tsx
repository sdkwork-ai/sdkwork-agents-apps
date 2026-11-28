/**
 * Shared modal shell.
 *
 * Owned by `@sdkwork/agents-pc-commons` as a domain-neutral primitive, so the
 * authoring dialog and the app's dialogs share stacking, focus and dismissal
 * behaviour. Keeping this module preserves the app package's historical import
 * path.
 */
export { ModalWrapper, type ModalWrapperProps } from '@sdkwork/agents-pc-commons';
