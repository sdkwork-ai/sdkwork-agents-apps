import { ShieldAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { PendingToolApproval } from "../services/agentApprovalService";

export interface ToolApprovalCardProps {
  readonly approval: PendingToolApproval;
  readonly busy: boolean;
  readonly onApprove: () => void;
  readonly onDeny: () => void;
}

/**
 * Inline approval card for a tool call the turn loop suspended on.
 *
 * Approving authorizes exactly one execution of the tool in this session; the
 * following call asks again, so the card never implies a standing grant.
 */
export function ToolApprovalCard({ approval, busy, onApprove, onDeny }: ToolApprovalCardProps) {
  const { t } = useTranslation("chat");
  return (
    <div
      data-testid="tool-approval-card"
      className="flex flex-col gap-3 rounded-2xl border border-amber-300/70 bg-amber-50/80 px-4 py-3 dark:border-amber-400/30 dark:bg-amber-500/10"
    >
      <div className="flex items-start gap-2">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-800 dark:text-amber-100">
            {t("toolApproval.title")}
          </p>
          <p className="mt-1 break-words text-xs text-slate-600 dark:text-amber-200/80">
            {approval.prompt}
          </p>
          <p className="mt-1 break-all font-mono text-[11px] text-slate-400 dark:text-amber-200/50">
            {approval.toolId}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onDeny}
          disabled={busy}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/15 dark:text-gray-300 dark:hover:bg-white/5"
        >
          {t("toolApproval.deny")}
        </button>
        <button
          type="button"
          onClick={onApprove}
          disabled={busy}
          className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {t("toolApproval.approve")}
        </button>
      </div>
    </div>
  );
}
