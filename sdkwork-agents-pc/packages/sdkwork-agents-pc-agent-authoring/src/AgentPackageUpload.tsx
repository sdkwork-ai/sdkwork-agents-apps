import { useCallback, useRef, useState } from 'react';
import { FileArchive, UploadCloud } from 'lucide-react';

import type { AgentArchiveDistribution } from '@sdkwork/agents-pc-core/domain/agentRuntimeCatalog';

import {
  AGENT_ARCHIVE_ACCEPT,
  AGENT_ARCHIVE_MAX_BYTES,
  formatAgentArchiveSize,
  isAgentArchiveFile,
} from './agentArchivePackage';
import { t } from './i18n';

export interface AgentPackageUploadProps {
  /** Disables interaction while a parent transition is in flight. */
  disabled?: boolean;
  /** Action label on the upload button; hosts pass a create or update verb. */
  submitLabel?: string;
  /**
   * Persists the archive for the created agent and returns its descriptor.
   *
   * The implementation owns the checksum: the descriptor it resolves with is
   * handed to the flow as-is, so the archive is hashed exactly once per upload.
   */
  upload(file: File, onProgress: (ratio: number) => void): Promise<AgentArchiveDistribution>;
  onUploaded(distribution: AgentArchiveDistribution, file: File): void;
}

/**
 * Step two for a local-execution agent: upload the zip installation archive.
 *
 * The archive is stored in Drive and then parsed for the agent definition; the
 * flow hands the uploaded file and descriptor to its consumer. The component
 * validates the format and size with the shared archive rules, reports
 * progress, and hands both to the flow.
 */
export function AgentPackageUpload({
  disabled = false,
  submitLabel = t('agents.authoring.package.defaultSubmit'),
  upload,
  onUploaded,
}: AgentPackageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = useCallback((next: File | undefined) => {
    if (!next) {
      return;
    }
    if (!isAgentArchiveFile(next)) {
      setError(t('agents.authoring.package.acceptError'));
      setFile(null);
      return;
    }
    setError('');
    setProgress(0);
    setFile(next);
  }, []);

  const start = async (): Promise<void> => {
    if (!file || busy || disabled) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      onUploaded(await upload(file, (ratio) => setProgress(ratio)), file);
    } catch (uploadError) {
      console.error('Agent package upload failed', uploadError);
      setError(
        uploadError instanceof Error && uploadError.message
          ? uploadError.message
          : t('agents.authoring.package.uploadFailed'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div
        className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#151517] p-6 text-center"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          pick(event.dataTransfer.files[0]);
        }}
      >
        <FileArchive className="mx-auto mb-2 text-[#00B42A]" size={28} />
        <div className="text-sm font-medium text-slate-800 dark:text-gray-200">
          {file ? file.name : t('agents.authoring.package.dropHint')}
        </div>
        <div className="mt-1 text-[11px] text-slate-500 dark:text-gray-500">
          {file
            ? t('agents.authoring.package.selectedHint', {
              size: formatAgentArchiveSize(file.size) ?? '',
            })
            : t('agents.authoring.package.sizeHint', {
              size: AGENT_ARCHIVE_MAX_BYTES / (1024 * 1024),
            })}
        </div>
        <button
          className="mt-3 inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-gray-300 bg-slate-900/5 dark:bg-white/5 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors disabled:opacity-50"
          disabled={busy || disabled}
          onClick={() => inputRef.current?.click()}
          type="button"
        >
          <UploadCloud size={14} />
          {file ? t('agents.authoring.package.reselect') : t('agents.authoring.package.select')}
        </button>
        <input
          accept={AGENT_ARCHIVE_ACCEPT}
          className="hidden"
          onChange={(event) => pick(event.target.files?.[0])}
          ref={inputRef}
          type="file"
        />
      </div>

      {busy || progress > 0 ? (
        <div aria-label={t('agents.authoring.package.progressLabel')} className="h-1.5 w-full overflow-hidden rounded bg-slate-200 dark:bg-white/10">
          <div
            className="h-full rounded bg-[#00B42A] transition-all"
            style={{ width: `${Math.max(4, Math.round(progress * 100))}%` }}
          />
        </div>
      ) : null}

      {error ? (
        <div className="rounded bg-amber-500/5 p-2.5 text-[12px] leading-relaxed text-amber-600 dark:text-amber-400">
          {error}
        </div>
      ) : null}

      <button
        className="w-full rounded bg-[#00B42A] px-4 py-2 text-sm text-white transition-colors hover:bg-[#00A32A] disabled:cursor-not-allowed disabled:opacity-50"
        disabled={!file || busy || disabled}
        onClick={() => void start()}
        type="button"
      >
        {busy || progress > 0
          ? t('agents.authoring.package.uploading', { percent: Math.round(progress * 100) })
          : submitLabel}
      </button>
    </div>
  );
}
