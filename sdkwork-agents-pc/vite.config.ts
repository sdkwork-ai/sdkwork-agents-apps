import { resolveBrowserDistOutDir } from '../../../sdkwork-specs/tools/browser-dist-layout.mjs';
import { DEV_SERVER_WATCH_IGNORED, createDevApiProxy } from '../../tools/dev-server-config.mjs';
import { readFileSync } from 'node:fs';
function resolveViteEnvironment(mode: string | undefined, processEnv = process.env) {
  const profileMatch = /^(standalone|cloud)\.(development|test|staging|demo|production)$/u.exec(mode ?? '');
  return profileMatch?.[2]
    ?? (['development', 'test', 'staging', 'demo', 'production'].includes(processEnv.SDKWORK_ENVIRONMENT ?? '')
      ? (processEnv.SDKWORK_ENVIRONMENT ?? 'production')
      : 'production');
}
import path from 'node:path';

import {
  createSdkworkCredentialEntryBootstrapVitePlugin,
  createSdkworkPublicApplicationAccessTokenVitePlugin,
} from '@sdkwork/iam-credential-entry/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const PROFILE_MODE_PATTERN = /^(standalone|cloud)\.(development|test|staging|demo|production)$/u;

export default defineConfig(({ mode }) => {
  const environment = resolveViteEnvironment(mode, process.env);
  const env = loadEnv(mode, __dirname, '');
  const credentialEntryBootstrapAccessToken = process.env.SDKWORK_ACCESS_TOKEN ?? '';
  // The committed public application access token is public isolation material
  // (`APP_ACCESS_TOKEN_SPEC.md`): the selected per-scope file is the only
  // credential a renderer may carry, and a private operator or session
  // credential must never be embedded.
  const publicApplicationAccessToken = env.SDKWORK_ACCESS_TOKEN
    ?? process.env.SDKWORK_ACCESS_TOKEN;
  const profileMode = PROFILE_MODE_PATTERN.test(mode ?? '') ? mode : undefined;

  return {
    plugins: [
      // Every lifecycle, production included, carries the committed public
      // application access token. Without it the first credential-entry request
      // fails before dispatch with "access-token-only request requires
      // Access-Token before request dispatch"
      // (IAM_CREDENTIAL_ENTRY_SPEC.md section 4/5).
      ...(profileMode
        ? [createSdkworkPublicApplicationAccessTokenVitePlugin({
          accessToken: publicApplicationAccessToken,
          environment,
          profileId: profileMode,
        })]
        : []),
      // The bootstrap credential reaches the renderer only through the shared
      // IAM plugin (dev-server HTML injection as
      // `globalThis.__SDKWORK_CREDENTIAL_ENTRY_BOOTSTRAP_ACCESS_TOKEN__`).
      // Applications MUST NOT fork the serialization or lifecycle gating
      // (IAM_CREDENTIAL_ENTRY_SPEC.md section 2/4/5). This is the development-only
      // user-private handoff; the public application token above is a different
      // credential class and is injected first.
      createSdkworkCredentialEntryBootstrapVitePlugin({
        accessToken: credentialEntryBootstrapAccessToken,
        environment,
        repoRoot: path.resolve(__dirname, '../..'),
      }),
      react(),
      tailwindcss(),
      {
        // Dev shadow (BROWSER_RUNTIME_ENV_SPEC section 2-3): serve the
        // per-profile etc/browser source for public/runtime-env.json so a
        // deploy-time document cannot poison the dev server.
        name: 'sdkwork-agents-pc-runtime-env-dev-shadow',
        configureServer(server) {
          server.middlewares.use('/runtime-env.json', (req, res, next) => {
            if (req.method !== 'GET' && req.method !== 'HEAD') {
              next();
              return;
            }
            const profileId = profileMode ?? 'standalone.development';
            const source = path.resolve(__dirname, 'etc', 'browser', `runtime-env.${profileId}.json`);
            res.setHeader('Content-Type', 'application/json');
            res.end(readFileSync(source, 'utf8'));
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
      // Workspace packages ship TypeScript sources; a compiled `.js` sibling in
      // `src/` is a stale build artifact (gitignored), never the authority.
      // Vite's default order would pick that `.js` over the `.ts` source and
      // silently run an older implementation, so TypeScript wins here.
      extensions: ['.mts', '.ts', '.tsx', '.mjs', '.js', '.jsx', '.json'],
      // Generated SDK trees ship their own pinned `@sdkwork/sdk-common`
      // (1.0.9) inside their npm `node_modules`; without dedupe the dev
      // pre-bundle resolves that stale copy for every importer, and consumers
      // that use the workspace surface (1.0.10, e.g. `getApiHostForEnvironment`
      // from `sdkwork-core-pc-react`) fail with "does not provide an export".
      dedupe: ['react', 'react-dom', '@sdkwork/sdk-common', '@sdkwork/utils'],
    },
    build: {
      outDir: resolveBrowserDistOutDir(resolveViteEnvironment(mode, process.env)),
      rollupOptions: {
        output: {
          manualChunks(id) {
            const normalizedId = id.replaceAll('\\\\', '/');
            if (normalizedId.includes('/sdks/sdkwork-agents-app-sdk/')) return 'sdk-agents';
            if (normalizedId.includes('/sdkwork-iam/sdks/sdkwork-iam-app-sdk/')) return 'sdk-iam';
            if (normalizedId.includes('/sdkwork-drive/sdks/sdkwork-drive-app-sdk/')) return 'sdk-drive';
            if (normalizedId.includes('/sdkwork-assets/sdks/sdkwork-assets-app-sdk/')) return 'sdk-assets';
            if (normalizedId.includes('/sdkwork-community/sdks/sdkwork-community-app-sdk/')) return 'sdk-community';
            if (normalizedId.includes('/sdkwork-generations/sdks/sdkwork-generations-app-sdk/')) return 'sdk-generations';
            if (normalizedId.includes('/sdkwork-knowledgebase/')) return 'sdk-knowledgebase';
            if (normalizedId.includes('/sdkwork-skills/')) return 'sdk-skills';
            if (normalizedId.includes('/sdkwork-voice/')) return 'sdk-voice';
            if (!id.includes('node_modules')) return undefined;
            return undefined;
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      hmr: process.env.DISABLE_HMR !== 'true',
      port: 5195,
      // Server-side fan-out for the agent API prefixes. `pnpm dev` keeps the
      // loopback standalone gateway; `pnpm prod` points the same table at the
      // deployed edge declared by its topology profile (PNPM_SCRIPT_SPEC §3.1).
      proxy: createDevApiProxy(),
      // Editor/agent atomic writes create short-lived `.tmpdir` directories and
      // rename siblings (`*.TMP`); watching a locked temp file makes the dev
      // server die with EBUSY, so the watcher only follows real sources.
      watch: process.env.DISABLE_HMR === 'true'
        ? null
        : { ignored: [...DEV_SERVER_WATCH_IGNORED] },
    },
  };
});
