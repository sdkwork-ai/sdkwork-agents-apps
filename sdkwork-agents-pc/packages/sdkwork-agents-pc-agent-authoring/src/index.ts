/**
 * Shared agent authoring module: catalogs, contracts and identity.
 *
 * This entry is UI-free on purpose. A host that only needs role codes, visibility
 * vocabulary, category taxonomy, the authoring record type or the business-id
 * grammar imports from here and never pulls React into its bundle. The creation
 * UI lives in `@sdkwork/agents-pc-agent-authoring/creation`.
 */

export * from './agentAuthoringModel';
export * from './agentBusinessIdentity';
export * from './agentCreationModel';
export * from './agentRoleCatalog';
export * from './agentTaxonomy';
export * from './agentVisibility';
export * from './localExpertPackage';
