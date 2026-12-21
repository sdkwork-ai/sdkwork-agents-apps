import React from 'react';
import { CloudUpload, FolderOpen } from 'lucide-react';
import { formatCreativeTime } from '../presentation';
import { translateCreativeText } from '../i18n';

interface CreativeToolbarProps {
  title: string;
  /** Number of prompt turns in the session. */
  turnCount: number;
  /** Timestamp of the newest turn, when known. */
  lastUpdatedAt?: string;
  /** Switches the workbench to the asset catalog. */
  onOpenAssets: () => void;
  /** Whether the caller's automatic Drive sync is switched on. */
  autoSaveToDrive?: boolean;
  /** True while the auto-save switch is being persisted. */
  autoSaveBusy?: boolean;
  /** False when the preference endpoint is unavailable in this deployment. */
  autoSaveAvailable?: boolean;
  /** Switches automatic Drive sync of generated media on or off. */
  onToggleAutoSave?: () => void;
}

/**
 * Session header.
 *
 * This used to render four dropdown-looking controls (时间 / 生成模式 /
 * 操作类型 / 自资库) that were plain divs: none of them filtered or navigated,
 * so the page promised controls it never implemented. It now reports the real
 * session state and links to the asset catalog the results are saved into.
 */
export const CreativeToolbar: React.FC<CreativeToolbarProps> = ({
  title,
  turnCount,
  lastUpdatedAt,
  onOpenAssets,
  autoSaveToDrive,
  autoSaveBusy,
  autoSaveAvailable,
  onToggleAutoSave,
}) => {
  const updated = formatCreativeTime(lastUpdatedAt);
  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--ag-color-border,#E5EDF9)] px-6 dark:border-[#26262A]">
      <h1
        className="max-w-[min(48%,420px)] truncate text-[14px] font-medium text-[var(--ag-color-text-primary,#0A1B3D)] dark:text-gray-100"
        title={title}
      >
        {title}
      </h1>

      <div className="flex shrink-0 items-center gap-3 text-[11px] text-[var(--ag-color-text-secondary,#5B6B88)]">
        <span>
          {turnCount > 0
            ? translateCreativeText('agents.creative.toolbar.turns', { count: turnCount })
            : translateCreativeText('agents.creative.toolbar.noTurns')}
        </span>
        {updated && (
          <span className="hidden sm:inline text-[var(--ag-color-text-tertiary,#8A97AD)]">
            {translateCreativeText('agents.creative.toolbar.updatedAt', { time: updated })}
          </span>
        )}
        {autoSaveAvailable !== false && onToggleAutoSave && (
          <button
            type="button"
            disabled={autoSaveBusy === true}
            aria-pressed={autoSaveToDrive === true}
            title={translateCreativeText('agents.creative.toolbar.autoSaveHint')}
            onClick={onToggleAutoSave}
            className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4080FF] disabled:cursor-wait disabled:opacity-60 ${
              autoSaveToDrive
                ? 'bg-[var(--ag-color-primary-subtle,#E8F0FF)] text-[var(--ag-color-primary,#165DFF)]'
                : 'text-[var(--ag-color-text-secondary,#5B6B88)] hover:bg-[var(--ag-color-primary-subtle,#E8F0FF)] hover:text-[var(--ag-color-primary,#165DFF)]'
            }`}
          >
            <CloudUpload size={13} />
            {translateCreativeText(
              autoSaveToDrive
                ? 'agents.creative.toolbar.autoSaveOn'
                : 'agents.creative.toolbar.autoSaveOff',
            )}
          </button>
        )}
        <button
          type="button"
          onClick={onOpenAssets}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--ag-color-primary,#165DFF)] transition-colors hover:bg-[var(--ag-color-primary-subtle,#E8F0FF)] hover:text-[var(--ag-color-primary-hover,#4080FF)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4080FF]"
        >
          <FolderOpen size={13} />
          {translateCreativeText('agents.creative.toolbar.assets')}
        </button>
      </div>
    </div>
  );
};
