import { useEffect, useState } from 'react';

import { AGENT_VISIBILITY_SCOPES } from '@sdkwork/agents-pc-agent-authoring';
import type { AgentRecord } from '@sdkwork/agents-pc-core/sdk/agentsBackendSdkClient';

import { useAgentAdminCopy } from './agentAdminCopy.ts';
import { updateManagedAgentVisibility } from './agentVisibilityService.ts';
import { RoleMultiSelect } from './components/RoleMultiSelect.tsx';
import { SurfaceDrawer } from './components/SurfaceOverlay.tsx';

const INPUT_CLASS =
  'w-full rounded-md border border-zinc-700 bg-zinc-800/60 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-60 dark:placeholder:text-[#B4B7BE]';
const LABEL_TEXT_CLASS = 'text-xs font-medium text-zinc-400 dark:text-[#8A8E96]';
const SECONDARY_BUTTON_CLASS =
  'rounded-md border border-zinc-700 bg-zinc-800/60 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-700/60 disabled:opacity-60';
const PRIMARY_BUTTON_CLASS =
  'rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-60';

export interface AgentVisibilityDrawerProps {
  /** Agent being governed; `null` renders no drawer. */
  record: AgentRecord | null;
  onClose(): void;
  /** Receives the saved record, so the page can reflect it without a refetch. */
  onSaved(record: AgentRecord): void;
  /** Tenant IAM role catalog supplied by the host. */
  assignableRoles?: readonly { code: string; label: string }[];
}

/**
 * Scope and visible-role editor of one managed agent.
 *
 * It owns exactly the two governance fields and nothing else: display name,
 * category, manifest and package belong to the agent editor, and the creation
 * flow never touches this state. Saving with the version the drawer opened
 * with keeps the write optimistic (`expectedVersion`).
 */
export function AgentVisibilityDrawer({
  record,
  onClose,
  onSaved,
  assignableRoles,
}: AgentVisibilityDrawerProps) {
  const copy = useAgentAdminCopy();
  const [visibility, setVisibility] = useState<AgentRecord['visibility']>('private');
  const [roleCodes, setRoleCodes] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!record) return;
    setVisibility(record.visibility);
    setRoleCodes([...record.allowedRoleCodes]);
    setSubmitting(false);
    setError(null);
  }, [record]);

  if (!record) return null;

  const save = async (): Promise<void> => {
    setSubmitting(true);
    setError(null);
    try {
      const saved = await updateManagedAgentVisibility(
        record.agentId,
        { visibility, allowedRoleCodes: roleCodes },
        record.version,
      );
      onSaved(saved);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SurfaceDrawer
      open
      title={copy.visibilityPage.drawerTitle(record.displayName)}
      description={record.agentId}
      onClose={() => {
        if (!submitting) onClose();
      }}
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            className={SECONDARY_BUTTON_CLASS}
            onClick={onClose}
            disabled={submitting}
          >
            {copy.edit.cancel}
          </button>
          <button
            type="button"
            className={PRIMARY_BUTTON_CLASS}
            onClick={() => void save()}
            disabled={submitting}
          >
            {copy.edit.submit}
          </button>
        </div>
      }
    >
      <div className="grid gap-4">
        {error ? (
          <p role="alert" className="text-sm text-red-400">
            {copy.errors.requestFailed(error)}
          </p>
        ) : null}
        <label className="admin-field--inline">
          <span className={LABEL_TEXT_CLASS}>{copy.table.visibility}</span>
          <select
            className={INPUT_CLASS}
            value={visibility}
            onChange={(event) => {
              const next = event.target.value;
              if ((AGENT_VISIBILITY_SCOPES as readonly string[]).includes(next)) {
                setVisibility(next as AgentRecord['visibility']);
              }
            }}
            disabled={submitting}
          >
            {AGENT_VISIBILITY_SCOPES.map((option) => (
              <option key={option} value={option}>
                {copy.visibility[option]}
              </option>
            ))}
          </select>
          <span className="text-xs text-zinc-500 dark:text-[#B4B7BE]">{copy.visibilityPage.scopeHint}</span>
        </label>
        <div className="grid gap-1.5">
          <RoleMultiSelect
            value={roleCodes}
            onChange={setRoleCodes}
            roles={assignableRoles}
            disabled={submitting}
          />
          <span className="text-xs text-zinc-500 dark:text-[#B4B7BE]">{copy.visibilityPage.rolesHint}</span>
        </div>
      </div>
    </SurfaceDrawer>
  );
}
