# Repository Guidelines

## SDKWORK Soul

Read `../../../sdkwork-specs/SOUL.md` before executing application tasks. Start with the sections that route the current task; do not treat related-spec references as a startup bundle.

## SDKWORK Standards

The canonical global standards index is `../../../sdkwork-specs/README.md`; `../../../sdkwork-specs/AGENTS_SPEC.md` governs this entrypoint. Read the relevant task-matrix row first, then only the selected authority. Do not copy global `*_SPEC.md` bodies locally.

## Application Identity

Read `agent.app.config.json` for application identity, SDK/API inventory, release metadata, packaging, or app-owned capabilities. Runtime environment values come from the application configuration adapters and repository deployable-root `../../etc/`, not the app manifest.

## Local Dictionary Structure

- `specs/` and nearest package `specs/component.spec.json`: application and component contracts.
- `etc/`: deployable-root source configuration and parent topology delegation authority.
- `packages/`: feature, core, composed service, and desktop packages.
- `src/`: application composition root and runtime bootstrap.
- `config/`: desktop and server runtime adapters.
- `tests/`: application contract and architecture tests.

## Spec Resolution Order

Use dynamic progressive loading: read this file and `../../AGENTS.md`, then the applicable local contract, then the relevant row in `../../../sdkwork-specs/README.md`, and only then inspect implementation files. Load language-specific standards on demand only.

## Required Specs By Task Type

Code changes load `../../../sdkwork-specs/CODE_STYLE_SPEC.md`, `../../../sdkwork-specs/NAMING_SPEC.md`, and only the touched `TYPESCRIPT_CODE_SPEC.md`, `FRONTEND_CODE_SPEC.md`, or `RUST_CODE_SPEC.md`. Language-specific specs are on-demand only. Package commands load `../../../sdkwork-specs/PNPM_SCRIPT_SPEC.md`; packaging workflow changes load `../../../sdkwork-specs/GITHUB_WORKFLOW_SPEC.md`. SDK integration loads `../../../sdkwork-specs/APP_SDK_INTEGRATION_SPEC.md`; uploads load `../../../sdkwork-specs/DRIVE_SPEC.md`.

## Code Style Rules

Consume remote capabilities only through composed application SDKs declared by `specs/component.spec.json`. Use `@sdkwork/utils` shared helpers, the application TokenManager, and bootstrap-owned client construction. UI and feature packages must not create SDK clients, raw HTTP transports, authentication headers, local upload providers, or fake-success fallbacks.

## Build, Test, and Verification

Choose the narrowest checks for the changed surface, then run application typecheck, contract tests, and build before completion. Run workspace-wide `pnpm check` and `pnpm verify` only when the change crosses the application boundary.

## Agent Execution Rules

The PC application is a static Vite client with optional Tauri desktop hosting. Agents, IAM, Drive, and other remote capabilities use composed SDKs; Drive uploads use the Drive Uploader and persist canonical `drive://` resources only. Rust agent runtime SPI and persistence remain owned by `../../../sdkwork-kernel/`. Do not introduce a Node proxy, provider secrets in the browser, generated transport imports, or duplicated kernel logic.

## Task-Specific Standards

API work loads `../../../sdkwork-specs/API_SPEC.md` and its validators. List/search work loads `../../../sdkwork-specs/PAGINATION_SPEC.md` and `check-pagination.mjs`. Source configuration work loads `../../../sdkwork-specs/SOURCE_CONFIG_SPEC.md` and `check-source-config-standard.mjs`. SDK consumer work runs `check-app-sdk-consumer-imports.mjs`.

## Human Review Rules

Human review is required for public API changes, security exceptions, database migrations, generated SDK ownership changes, destructive operations, and kernel dependency boundary changes.

<!-- SDKWORK-TENANT-IDENTITY-STANDARD: v1 -->
## Tenant Identity Is Server-Resolved (API_SPEC §10, FRONTEND_SPEC §6)

The caller's tenant and organization are resolved by the server from the verified credential.
A client does not choose them.

- A client MUST NOT supply `tenantId`, `organizationId`, `tenant_id`, `organization_id`,
  `X-Tenant-Id`, or an equivalent value to identify **the caller's own** tenant or organization.
  Ordinary business traffic is authenticated by `Authorization` and `Access-Token` alone; the
  server resolves ambient scope from those credentials. Passing the caller's own tenant id is a
  defect even when the server would verify it, because it creates a second tenant authority that
  disagrees across surfaces — a desktop WebView and a browser tab hold separate token stores — and
  then fails closed for reasons unrelated to the request.
- A client MUST NOT decode a JWT to obtain `tenant_id`, `organization_id`, `user_id`, or any
  authorization-bearing claim and send it as request context. A tenant value the server
  *projected* into a session response MAY be read for display, but it is not a credential.
- The only permitted client-supplied tenant and organization ids are **target** ids of an
  administration operation: tenant or organization CRUD, cross-tenant membership, installation or
  application provisioning, or an organization-scoped business resource the caller is explicitly
  authorized to act in. Those operations are `backend-admin` or platform scoped, declare a
  platform/cross-tenant permission, and are verified server-side; a caller lacking the permission
  is rejected with `40301`/`40303`, never silently defaulted to a scope.
- When a client cannot resolve a tenant projection, it MUST still send the request with its
  credential and let the server resolve scope or reject it. A client-side throw before dispatch is
  a defect: it makes routing, account-group selection, and mock accounts unreachable and surfaces
  as "the request was never sent".

Authority: `../../../sdkwork-specs/API_SPEC.md` section 10, `../../../sdkwork-specs/FRONTEND_SPEC.md` section 6.

Verification (from the repository root):

```bash
node ../../../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .
node ../../../sdkwork-specs/tools/sync-agent-tenant-identity-standard.mjs --root . --check
```

The first fails when a protected contract declares a current-tenant selector; the second fails
when this block is out of date.
<!-- /SDKWORK-TENANT-IDENTITY-STANDARD: v1 -->
