/**
 * Distinct loading, error, and empty surfaces for an asset library.
 *
 * Authority: `ASSET_SPEC.md` section 9.1. A failed request must never present
 * as an empty library, and every empty library names what it holds plus the
 * primary create action.
 */
import React from 'react';
import { Inbox, Loader2, TriangleAlert } from 'lucide-react';

import { t } from '../../i18n';

export interface LibraryEmptyStateProps {
  title: string;
  hint: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const LibraryEmptyState: React.FC<LibraryEmptyStateProps> = ({
  title,
  hint,
  actionLabel,
  onAction,
}) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-6 py-16 text-center">
    <div className="flex h-14 w-14 items-center justify-center rounded-ag-pill bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-icon-default,#5B6B88)]">
      <Inbox size={26} />
    </div>
    <p className="mt-2 text-sm font-semibold text-[var(--ag-color-text-primary,#0A1B3D)]">{title}</p>
    <p className="max-w-md text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">{hint}</p>
    {actionLabel !== undefined && onAction !== undefined ? (
      <button
        type="button"
        onClick={onAction}
        className="mt-3 rounded-ag-md bg-[var(--ag-color-primary,#165DFF)] px-3 py-1.5 text-xs font-medium text-[var(--ag-color-primary-on,#FFFFFF)] hover:bg-[var(--ag-color-primary-hover,#4080FF)]"
      >
        {actionLabel}
      </button>
    ) : null}
  </div>
);

/** @returns a centered loading surface while a library page loads. */
export const LibraryLoadingState: React.FC<{ label?: string }> = ({
  label = t('agents.assets.library.states.loading'),
}) => (
  <div className="flex flex-1 items-center justify-center gap-2 py-16 text-sm text-[var(--ag-color-text-secondary,#5B6B88)]">
    <Loader2 size={16} className="animate-spin" />
    <span>{label}</span>
  </div>
);

export interface LibraryErrorStateProps {
  message: string;
  onRetry: () => void;
}

/** @returns a retryable error surface for a failed library page. */
export const LibraryErrorState: React.FC<LibraryErrorStateProps> = ({ message, onRetry }) => (
  <div className="mx-6 mb-4 flex items-start gap-2 rounded-ag-md bg-[var(--ag-color-danger,#F53F3F)]/10 px-4 py-3 text-sm text-[var(--ag-color-danger,#F53F3F)]">
    <TriangleAlert size={16} className="mt-0.5 shrink-0" />
    <div className="flex-1">
      <p>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 text-xs font-medium underline underline-offset-2"
      >
        {t('agents.assets.library.states.retry')}
      </button>
    </div>
  </div>
);
