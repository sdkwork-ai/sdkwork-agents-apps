import * as esbuild from "esbuild";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const scriptsRoot = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(scriptsRoot, "..");

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: {
    "deployment-profile": { type: "string", default: "standalone" },
    environment: { type: "string", default: "development" },
    // Online dev overlay (`APP_ONLINE_DEV_SPEC.md` §4): pin one declared
    // deployed edge in the generated runtime env instead of the multi-brand
    // build family. Never written back to a committed profile file.
    "api-origin": { type: "string" },
  },
  strict: true,
});
const deploymentProfile = values["deployment-profile"];
const environment = values.environment;
if (!new Set(["standalone", "cloud"]).has(deploymentProfile)) {
  throw new Error("--deployment-profile must be standalone or cloud");
}
if (!new Set(["development", "test", "staging", "production"]).has(environment)) {
  throw new Error("--environment must be development, test, staging, or production");
}
const profileId = `${deploymentProfile}.${environment}`;
const runtimeConfigPath = path.join(
  appRoot,
  "config",
  "mini-program",
  `runtime-env.${profileId}.json`,
);
if (!existsSync(runtimeConfigPath)) {
  throw new Error(`Mini program runtime profile does not exist: ${runtimeConfigPath}`);
}
const runtimeConfig = JSON.parse(readFileSync(runtimeConfigPath, "utf8"));

function resolveOnlineDevEdgeOrigin(raw) {
  const value = String(raw ?? "").trim();
  if (!value) {
    return "";
  }
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`--api-origin must be an absolute HTTPS origin, got ${value}`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error(`--api-origin must use HTTPS, got ${value}`);
  }
  if (parsed.port !== "" || parsed.username !== "" || parsed.password !== "") {
    throw new Error(`--api-origin must be a domain-only origin without a port or credentials, got ${value}`);
  }
  if (parsed.pathname !== "/" || parsed.search !== "" || parsed.hash !== "") {
    throw new Error(`--api-origin must be an origin without path, query, or fragment, got ${value}`);
  }
  return parsed.origin;
}

const onlineDevEdgeOrigin = resolveOnlineDevEdgeOrigin(values["api-origin"]);
if (onlineDevEdgeOrigin) {
  // The runtime reads these keys from the generated module; both the app API
  // base and the platform gateway base belong to the selected edge.
  runtimeConfig.SDKWORK_AGENTS_APP_API_BASE_URL = `${onlineDevEdgeOrigin}/app/v3/api`;
  if (typeof runtimeConfig.SDKWORK_AGENTS_PLATFORM_API_GATEWAY_HTTP_URL === "string") {
    runtimeConfig.SDKWORK_AGENTS_PLATFORM_API_GATEWAY_HTTP_URL = onlineDevEdgeOrigin;
  }
}
for (const [key, expected] of Object.entries({
  SDKWORK_DEPLOYMENT_PROFILE: deploymentProfile,
  SDKWORK_ENVIRONMENT: environment,
  SDKWORK_PROFILE_ID: profileId,
  SDKWORK_RUNTIME_TARGET: "mini-program",
})) {
  if (runtimeConfig[key] !== expected) {
    throw new Error(`${profileId} must declare ${key}=${expected}`);
  }
}
const runtimeDir = path.join(appRoot, "src", "runtime");
mkdirSync(runtimeDir, { recursive: true });

// The manifest records the page projection the bundle was produced for, so a
// stale bundle is detectable from the build output alone
// (`MINI_PROGRAM_APP_ARCHITECTURE_SPEC.md` section 5).
const appJson = JSON.parse(readFileSync(path.join(appRoot, "src", "app.json"), "utf8"));
const tabBarPages = (appJson.tabBar?.list ?? []).map((entry) => entry.pagePath);
const subPackages = (appJson.subPackages ?? []).map((entry) => ({
  root: entry.root,
  pages: [...entry.pages],
}));

// Generated sibling SDK trees pin their own `@sdkwork/sdk-common` (1.0.9)
// inside their npm `node_modules`. That copy is incomplete for a bundle build
// (its dist imports sibling files it does not ship), so the runtime bundle
// resolves the workspace package this app declares (workspace:*) instead.
const sdkCommonRoot = path.join(appRoot, "node_modules", "@sdkwork", "sdk-common");
if (!existsSync(path.join(sdkCommonRoot, "dist", "index.js"))) {
  throw new Error(`@sdkwork/sdk-common is not built at ${sdkCommonRoot}; run pnpm install/build first.`);
}

await esbuild.build({
  entryPoints: [path.join(appRoot, "src/bootstrap/runtimeBundle.ts")],
  bundle: true,
  outfile: path.join(runtimeDir, "agents-app.js"),
  platform: "browser",
  format: "cjs",
  alias: {
    "@sdkwork/sdk-common": sdkCommonRoot,
  },
  // The devtools run the bundle as ES6+ (`project.config.json` sets `es6: true`),
  // so the target tracks the language level the runtime actually executes.
  // es2020 keeps BigInt literals from `@sdkwork/utils` intact instead of emitting
  // code that esbuild warns may crash.
  target: "es2020",
  minifySyntax: true,
  minifyWhitespace: true,
  minifyIdentifiers: false,
  legalComments: "none",
  logLevel: "info",
});

writeFileSync(
  path.join(runtimeDir, "runtime-env.js"),
  `module.exports = ${JSON.stringify(runtimeConfig, null, 2)};\n`,
  "utf8",
);
writeFileSync(
  path.join(runtimeDir, "build-manifest.json"),
  `${JSON.stringify({
    deploymentProfile,
    environment,
    profileId,
    runtimeTarget: "mini-program",
    platform: "MP_WEIXIN",
    pages: appJson.pages,
    subPackages,
    tabBarPages,
    onlineDevEdgeOrigin: onlineDevEdgeOrigin || null,
  }, null, 2)}\n`,
  "utf8",
);
