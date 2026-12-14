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
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createSdkworkCredentialEntryBootstrapVitePlugin,
  createSdkworkPublicApplicationAccessTokenVitePlugin,
} from "@sdkwork/iam-credential-entry/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const appRoot = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(appRoot, "../..");
const PROFILE_MODE_PATTERN = /^(standalone|cloud)\.(development|test|staging|demo|production)$/u;

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, appRoot, "");
  const environment = resolveViteEnvironment(mode, process.env);
  // The committed public application access token is the only credential a
  // renderer may carry (`APP_ACCESS_TOKEN_SPEC.md`); session and private
  // operator credentials never belong in a browser artifact.
  const publicApplicationAccessToken = env.SDKWORK_ACCESS_TOKEN
    ?? process.env.SDKWORK_ACCESS_TOKEN;
  const profileMode = PROFILE_MODE_PATTERN.test(mode ?? '') ? mode : undefined;
  // The bootstrap credential reaches the renderer only through the IAM Vite
  // plugin below (dev-server HTML injection as
  // `globalThis.__SDKWORK_CREDENTIAL_ENTRY_BOOTSTRAP_ACCESS_TOKEN__`).
  // `define['process.env.SDKWORK_ACCESS_TOKEN']` is NOT a valid handoff: Vite 6
  // client dev transforms do not guarantee ordinary define replacement reaches
  // linked source packages (IAM_CREDENTIAL_ENTRY_SPEC.md section 2/4/5).
  return {
    build: {
      outDir: resolveBrowserDistOutDir(environment),
      emptyOutDir: true,
    },
    plugins: [
      // Production and test renderers carry the selected profile's public
      // application access token (`IAM_CREDENTIAL_ENTRY_SPEC.md` section 4);
      // without it the first credential-entry request fails before dispatch
      // with "access-token-only request requires Access-Token before request
      // dispatch".
      ...(profileMode
        ? [createSdkworkPublicApplicationAccessTokenVitePlugin({
          accessToken: publicApplicationAccessToken,
          environment,
          profileId: profileMode,
        })]
        : []),
      createSdkworkCredentialEntryBootstrapVitePlugin({
        accessToken: process.env.SDKWORK_ACCESS_TOKEN,
        environment,
        repoRoot,
      }),
      react(),
      tailwindcss(),
      {
        // Dev shadow (BROWSER_RUNTIME_ENV_SPEC section 2-3): serve the
        // per-profile etc/browser source for public/runtime-env.json so a
        // deploy-time document cannot poison the dev server.
        name: 'sdkwork-agents-h5-runtime-env-dev-shadow',
        configureServer(server) {
          server.middlewares.use('/runtime-env.json', (req, res, next) => {
            if (req.method !== 'GET' && req.method !== 'HEAD') {
              next();
              return;
            }
            const profileId = profileMode ?? 'standalone.development';
            const source = path.resolve(appRoot, 'etc', 'browser', `runtime-env.${profileId}.json`);
            res.setHeader('Content-Type', 'application/json');
            res.end(readFileSync(source, 'utf8'));
          });
        },
      },
    ],
    resolve: {
      alias: {
      },
      // Generated SDK trees pin their own `@sdkwork/sdk-common` (1.0.9) inside
      // their npm `node_modules`; without dedupe the dev pre-bundle resolves
      // that stale copy and consumers of the workspace surface fail with
      // "does not provide an export named ..." (same contract as the PC root).
      dedupe: ['react', 'react-dom', '@sdkwork/sdk-common', '@sdkwork/utils'],
    },
    server: {
      port: 5196,
      // Same fan-out contract as the PC surface: `pnpm prod` proxies the agent
      // API prefixes to the deployed edge it declares (PNPM_SCRIPT_SPEC §3.1).
      proxy: createDevApiProxy(),
      watch: { ignored: [...DEV_SERVER_WATCH_IGNORED] },
    },
  };
});
