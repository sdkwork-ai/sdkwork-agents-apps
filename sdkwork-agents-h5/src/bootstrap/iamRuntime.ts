/**
 * IAM runtime composition for the H5 root
 * (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 2).
 *
 * `@sdkwork/iam-h5-core` is the only package allowed to build IAM SDK clients
 * for this root, so this module owns the one path from resolved environment to
 * the `SdkworkIamService` the platform login surface consumes. It is
 * bootstrap-tier: no capability package imports the IAM SDK or service.
 */

import {
  clearAppSdkSessionTokens,
  persistAppSdkSessionTokens,
  readAppSdkSessionTokens,
} from "@sdkwork/agents-h5-core/session";
import {
  createIamH5RuntimeService,
  type CreateIamH5AppServiceInput,
  type IamH5RuntimeService,
} from "@sdkwork/iam-h5-core";

import { resolveEnvironment } from "./environment";

/** Session shape the IAM service hands back to the session bridge. */
interface IamSessionPayload {
  accessToken?: string;
  authToken?: string;
  expiresAt?: number;
  refreshToken?: string;
  sessionId?: string;
  userId?: string;
}

let runtime: IamH5RuntimeService | null = null;

function commitSession(session: unknown): IamSessionPayload {
  const incoming = (session ?? {}) as IamSessionPayload;
  const current = readAppSdkSessionTokens();
  const user = current?.user ?? (incoming.userId ? { id: incoming.userId } : undefined);
  const committed = persistAppSdkSessionTokens({
    ...(incoming.accessToken ? { accessToken: incoming.accessToken } : {}),
    ...(incoming.authToken ? { authToken: incoming.authToken } : {}),
    ...(incoming.expiresAt ? { expiresAt: incoming.expiresAt } : {}),
    ...(incoming.refreshToken ? { refreshToken: incoming.refreshToken } : {}),
    ...(incoming.sessionId ? { sessionId: incoming.sessionId } : {}),
    ...(user ? { user } : {}),
  });
  runtime?.setAccessToken(committed.accessToken);
  runtime?.setAuthToken(committed.authToken);
  return {
    ...(committed.accessToken ? { accessToken: committed.accessToken } : {}),
    ...(committed.authToken ? { authToken: committed.authToken } : {}),
    ...(committed.sessionId ? { sessionId: committed.sessionId } : {}),
  };
}

function readSessionUserId(): string | undefined {
  const session = readAppSdkSessionTokens();
  const id = session?.user?.id;
  return id === undefined || id === null ? undefined : String(id);
}

/**
 * Returns the singleton IAM runtime for this root.
 *
 * The client is built once and the token setters keep it aligned with the host
 * session store, because a session can be established after construction.
 */
export function getAgentsH5IamRuntime(): IamH5RuntimeService {
  if (runtime) {
    return runtime;
  }
  const environment = resolveEnvironment();
  const session = readAppSdkSessionTokens();
  const input: CreateIamH5AppServiceInput = {
    baseUrl: environment.appbaseAppApiBaseUrl,
    clearSession: clearAppSdkSessionTokens,
    commitSession: commitSession as CreateIamH5AppServiceInput["commitSession"],
    readSessionUserId,
    ...(session?.accessToken ? { accessToken: session.accessToken } : {}),
    ...(session?.authToken ? { authToken: session.authToken } : {}),
  };
  runtime = createIamH5RuntimeService(input);
  return runtime;
}
