/**
 * Assignable IAM roles of an agent.
 *
 * The *code set* is business knowledge shared by every authoring and
 * governance surface, so it lives in this module. Presentation labels stay
 * per-surface (a Chinese console and a bilingual admin label the same code
 * differently), which is why the catalog carries a neutral default label and
 * hosts override it from their own copy bundle.
 */

/** One role that may be assigned to an agent. */
export interface AgentAssignableRole {
  code: string;
  label: string;
}

/** Stable role codes assignment accepts, matching the IAM role families. */
export const AGENT_ASSIGNABLE_ROLE_CODES: readonly string[] = [
  'app_user',
  'org_admin',
  'org_assistant',
  'org_auditor',
  'org_finance',
  'org_operations',
  'org_seat_admin',
  'org_team_seat_admin',
  'platform_system_admin',
  'platform_super_admin',
  'platform_developer',
  'open_platform_developer',
  'platform_ops',
  'platform_finance',
  'platform_content_operator',
  'skills_admin_operator',
  'skills_marketplace_user',
];

const DEFAULT_ROLE_LABELS: Record<string, string> = {
  app_user: 'App user',
  org_admin: 'Organization admin',
  org_assistant: 'Organization assistant',
  org_auditor: 'Organization auditor',
  org_finance: 'Organization finance',
  org_operations: 'Organization operations',
  platform_system_admin: 'Platform system admin',
  platform_super_admin: 'Platform super admin',
  org_seat_admin: 'Organization seat admin',
  org_team_seat_admin: 'Organization team seat admin',
  platform_developer: 'System developer',
  open_platform_developer: 'Open platform developer',
  platform_ops: 'System operations',
  platform_finance: 'Finance operator',
  platform_content_operator: 'Content operator',
  skills_admin_operator: 'Skills admin operator',
  skills_marketplace_user: 'Skills marketplace user',
};

/** Neutral default presentation; hosts localize through their copy bundle. */
export const AGENT_ASSIGNABLE_ROLES: readonly AgentAssignableRole[] =
  AGENT_ASSIGNABLE_ROLE_CODES.map((code) => ({
    code,
    label: DEFAULT_ROLE_LABELS[code] ?? code,
  }));

const ROLE_CODE_PATTERN = /^[a-z][a-z0-9_.-]{0,127}$/;

/**
 * Canonical role assignment: valid codes only, de-duplicated and sorted.
 *
 * Organization-defined codes stay assignable as long as they match the wire
 * pattern the backend validates, so a tenant-specific role is never silently
 * dropped from an existing record.
 */
export function normalizeAllowedRoleCodes(codes: readonly string[]): string[] {
  const unique = new Set<string>();
  for (const code of codes) {
    const normalized = code.trim();
    if (ROLE_CODE_PATTERN.test(normalized)) {
      unique.add(normalized);
    }
  }
  return [...unique].sort();
}
