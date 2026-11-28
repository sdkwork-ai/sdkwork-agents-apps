/**
 * Business identity of an agent created through authoring.
 *
 * The id is part of the creation contract, not of a transport: the app-api
 * console, the backend-api admin surface and any future surface must mint the
 * same shape (`agent.<client>.<slug>.<suffix>`), otherwise a record authored on
 * one surface cannot be addressed the same way on another. Keeping it here is
 * what lets each surface derive it without importing the other.
 */

import { uuid } from '@sdkwork/utils/id';

const CLIENT_SURFACE = 'pc';
const AGENT_ID_SUFFIX_LENGTH = 12;

function normalizeBusinessToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-+|-+$/gu, '')
    .slice(0, 48);
}

function compactUuidSuffix(): string {
  return uuid().replace(/-/gu, '').toLowerCase().slice(0, AGENT_ID_SUFFIX_LENGTH);
}

/** Mints the stable business id of a newly authored agent. */
export function createAgentBusinessId(name: string): string {
  const normalizedName = normalizeBusinessToken(name);
  return `agent.${CLIENT_SURFACE}.${normalizedName || 'managed'}.${compactUuidSuffix()}`;
}
