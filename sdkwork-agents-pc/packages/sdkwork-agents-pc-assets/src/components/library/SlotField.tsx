/**
 * One image slot field: upload, preview, and clear.
 *
 * Authority: `ASSET_SPEC.md` sections 6 and 9.2. The field only ever holds a
 * Drive node identity; it never renders a blob or data URL, and the upload goes
 * through the declared Drive image purpose.
 */
import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { cn } from '@sdkwork/agents-pc-commons';

import { t } from '../../i18n';
import { libraryService } from '../../services/LibraryService';
import { useDrivePreview } from './useDrivePreview';

/** A slot value as edited in a dialog. */
export interface SlotDraft {
  driveNodeId?: string;
  driveUri?: string;
}

export interface SlotFieldProps {
  label: string;
  hint?: string;
  value: SlotDraft;
  resourceId: string;
  onChange: (next: SlotDraft) => void;
  /** Renders a compact thumb instead of a large tile. */
  compact?: boolean;
}

export const SlotField: React.FC<SlotFieldProps> = ({
  label,
  hint,
  value,
  resourceId,
  onChange,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previewUrl = useDrivePreview(value.driveUri);

  const handlePick = () => {
    inputRef.current?.click();
  };

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await libraryService.uploadImageSlot(file, resourceId);
      onChange({ driveNodeId: uploaded.driveNodeId, driveUri: uploaded.driveUri });
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : t('agents.assets.editor.slot.uploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">
        {label}
      </span>
      <div
        className={cn(
          'relative flex items-center justify-center overflow-hidden rounded-ag-md border border-dashed',
          'border-[var(--ag-color-surface-strong,#DCE8F9)] bg-[var(--ag-color-surface-muted,#EAF1FB)]',
          compact ? 'h-20 w-20' : 'h-36 w-full',
        )}
      >
        {previewUrl !== undefined ? (
          <>
            <img src={previewUrl} alt={label} className="h-full w-full object-cover" />
            <button
              type="button"
              aria-label={t('agents.assets.editor.slot.remove', { label })}
              onClick={() => onChange({})}
              className="absolute right-1 top-1 rounded-ag-pill bg-black/50 p-1 text-white hover:bg-black/70"
            >
              <X size={12} />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={handlePick}
            disabled={uploading}
            className="flex h-full w-full flex-col items-center justify-center gap-1 text-xs text-[var(--ag-color-text-tertiary,#8A97AD)] hover:text-[var(--ag-color-primary,#165DFF)]"
          >
            {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
            <span>
              {uploading
                ? t('agents.assets.editor.slot.uploading')
                : t('agents.assets.editor.slot.upload')}
            </span>
          </button>
        )}
      </div>
      {hint !== undefined ? (
        <span className="text-[11px] text-[var(--ag-color-text-tertiary,#8A97AD)]">{hint}</span>
      ) : null}
      {error !== null ? <span className="text-[11px] text-[var(--ag-color-danger,#F53F3F)]">{error}</span> : null}
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={(event) => void handleFile(event)} />
    </div>
  );
};
