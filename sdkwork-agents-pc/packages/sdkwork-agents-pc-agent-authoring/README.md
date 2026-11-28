# SDKWork Agents PC Agent Authoring

Surface-neutral authoring module for managed agents. One creation flow serves the
user console (`app-api` via `ai.agents`) and the internal admin console
(`backend-api` via the same resource); each surface supplies its own persistence
ports and neither imports the other's package.

## Capability and domain

- Domain: `agents`
- Capability: `agent-authoring`
- Surface: `shared` — intentionally consumed by the app surface and the admin
  surface. It is not an app page package and not an admin page package.

## Public exports

| Entry | Contents | Consumer |
| --- | --- | --- |
| `.` (`src/index.ts`) | UI-free contracts: `AgentAuthoringConfig`, `AgentCreationServices`, `AgentBasicsDraft`, `buildAgentConfigFromBasics`, `createAgentBusinessId`, `AGENT_CATEGORY_TAXONOMY`, `AGENT_ASSIGNABLE_ROLE_CODES` / `normalizeAllowedRoleCodes`, `AGENT_VISIBILITY_SCOPES` / `DEFAULT_AGENT_VISIBILITY`, runtime descriptor re-exports | hosts that only need models, catalogs or identity |
| `./creation` (`src/creation.ts`) | `AgentCreationFlow`, `AgentBasicInfoDialog`, `AgentPackageUpload` plus the model and catalogs | a surface that mounts the create flow |
| `./archive` (`src/agentArchivePackage.ts`) | `uploadAgentArchive`, `isAgentArchiveFile`, `formatAgentArchiveSize`, `AGENT_ARCHIVE_MAX_BYTES`, `AGENT_ARCHIVE_ACCEPT` | any surface that uploads or validates an agent installation archive |

Overlay primitives (`ModalWrapper`, `ToastContainer`/`toast`) are **not** part of
this module: they are domain-neutral and owned by
`@sdkwork/agents-pc-commons`, so chat and admin surfaces use them without
depending on agent authoring. The archive checksum (`sha256Hex`) lives there too.

## Required SDK client surface

None. The module constructs no HTTP client and imports no generated SDK. The two
ports it needs are injected by the composing surface:

```ts
interface AgentCreationServices {
  createAgent(config: AgentAuthoringConfig): Promise<AgentAuthoringConfig>;
  updateAgent(id: string, patch: Partial<AgentAuthoringConfig>): Promise<AgentAuthoringConfig>;
  uploadPackage(input: { file: File; agentId: string; onProgress?: (ratio: number) => void }): Promise<AgentArchiveDistribution>;
}
```

- App surface binding: `@sdkwork/agents-pc-agents` →
  `src/services/agentCreationServices.ts` (`ai.agents` on the app-api + Drive).
- Admin surface binding: `@sdkwork/agents-pc-admin` →
  `src/agentManagedCreation.ts` (`ai.agents` on the backend-api + Drive).

The Drive upload port is resolved through `@sdkwork/agents-pc-core`'s injected
Drive SDK provider, which every host configures before first render.

## Configuration inputs

- `AgentCreationFlowProps.services` — required; no default transport exists.
- `AgentCreationFlowProps.categories` — deep-linkable category tree; the admin
  surface maps its live `ai.agentCategories` catalog onto it, the app surface
  uses the seeded taxonomy.
- `AgentCreationFlowProps.baseConfig` — editor defaults (`type`, model,
  temperature, memory).
- `AgentCreationFlowProps.onCompleted` / `onContinueToEditor` — navigation
  contract owned by the host.

## Extension points

- Add a capability panel to the create flow by extending the surface editor, not
  this module: authoring deliberately stops at "the record exists".
- Visibility and role governance are **not** authoring concerns. Scopes and the
  role code catalog are exported so governance surfaces stay consistent, but the
  create flow never writes either field.

## Security assumptions

- The module renders whatever the injected ports return; authorization is the
  backend resource's responsibility.
- The create payload does not choose visibility: a new record starts `private`
  (`DEFAULT_AGENT_VISIBILITY`) and reachability is granted on the dedicated
  visibility surface.
- `allowedRoleCodes` is sent as an empty list on create (every role) and is only
  written by the governance surface.

## Tests and verification

```sh
pnpm --filter @sdkwork/agents-pc typecheck
pnpm --filter @sdkwork/agents-pc test
pnpm --filter @sdkwork/agents-pc exec vite build --mode standalone.development
node ../sdkwork-specs/tools/check-component-port-bindings.mjs --root .
```

The managed-record mapping of the admin binding is covered by
`apps/sdkwork-agents-pc/tests/agent-managed-creation.test.ts`; the console
resource mapping by `tests/agent-create-visibility.test.ts`; the editor entry
contract by `tests/agent-kind-runtime.test.ts`.

## Example integration

```tsx
// App surface: app-api default, overridable by the host.
<AgentCreationFlow open={open} onClose={close} onCompleted={reload} />

// Admin surface: backend-api transport, no visibility fields.
<AgentCreationFlow
  open={open}
  onClose={close}
  onCompleted={reload}
  services={managedAgentCreationServices()}
  categories={managedAgentCategoryTaxonomy(categories, AGENT_CATEGORY_TAXONOMY)}
/>
```

Both profiles (standalone and cloud) mount the same module; only the SDK
transport differs.
