/**
 * Speaker library (我的发音人).
 *
 * Authority: `ASSET_SPEC.md` sections 7 and 9.1. The library lists every cloned
 * or uploaded speaker, exposes both clone capture modes, mirrors the clone state
 * from the voice profile, and keeps a failed speaker visible with its reason.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Mic, Play, Trash2, TriangleAlert } from 'lucide-react';
import { cn, toast } from '@sdkwork/agents-pc-commons';

import { libraryService } from '../services/LibraryService';
import {
  isSpeakerLibraryAvailable,
  speakerLibraryService,
  type SpeakerRecord,
} from '../services/SpeakerLibraryService';
import { CloneVoiceDialog } from '../components/voice/CloneVoiceDialog';
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryLoadingState,
} from '../components/library/LibraryStates';

const STATUS_LABEL: Record<string, string> = {
  training: '训练中',
  ready: '可用',
  failed: '克隆失败',
  disabled: '已停用',
};

const POLL_INTERVAL_MS = 5000;

function isPending(status: string): boolean {
  return status !== 'ready' && status !== 'failed' && status !== 'disabled';
}

export const SpeakerLibraryView: React.FC = () => {
  const available = useMemo(() => isSpeakerLibraryAvailable(), []);
  const [speakers, setSpeakers] = useState<SpeakerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setSpeakers(await speakerLibraryService.listSpeakers());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : '发音人加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!available) {
      setLoading(false);
      return undefined;
    }
    void load();
    return undefined;
  }, [available, load]);

  useEffect(() => {
    if (!available) return undefined;
    const pending = speakers.filter((speaker) => isPending(speaker.status));
    if (pending.length === 0) return undefined;
    const timer = window.setInterval(() => {
      for (const speaker of pending) {
        void speakerLibraryService
          .refreshSpeaker(speaker)
          .then((updated) => {
            setSpeakers((current) =>
              current.map((entry) => (entry.assetId === updated.assetId ? updated : entry)));
          })
          .catch(() => undefined);
      }
    }, POLL_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [available, speakers]);

  const handlePlay = async (speaker: SpeakerRecord) => {
    if (speaker.sampleDriveUri === undefined) {
      toast('该发音人暂无参考音频', 'info');
      return;
    }
    try {
      const url = await libraryService.resolvePreview(speaker.sampleDriveUri);
      await new Audio(url).play();
    } catch {
      toast('参考音频播放失败', 'error');
    }
  };

  const handleDelete = async (speaker: SpeakerRecord) => {
    if (!window.confirm(`确定删除发音人「${speaker.name}」吗？删除后不可恢复。`)) return;
    setBusyId(speaker.assetId);
    try {
      await speakerLibraryService.deleteSpeaker(speaker);
      setSpeakers((current) => current.filter((entry) => entry.assetId !== speaker.assetId));
      toast('发音人已删除', 'success');
    } catch (deleteError) {
      toast(deleteError instanceof Error ? deleteError.message : '删除失败', 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (!available) {
    return (
      <LibraryEmptyState
        title="发音人服务未启用"
        hint="当前部署未配置声音服务，配置后即可克隆声音并管理发音人。"
      />
    );
  }

  return (
    <section className="flex flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between px-6 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ag-color-text-primary,#0A1B3D)]">
            我的发音人
            <span className="ml-2 text-xs font-normal text-[var(--ag-color-text-tertiary,#8A97AD)]">
              {speakers.length} 个
            </span>
          </h2>
          <p className="text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">
            克隆声音支持现场录制与本地文件上传，训练完成后可用于配音与视频生成。
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCloneOpen(true)}
          className="flex items-center gap-1.5 rounded-ag-md bg-[var(--ag-color-primary,#165DFF)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--ag-color-primary-hover,#4080FF)]"
        >
          <Mic size={13} />
          克隆声音
        </button>
      </div>

      {loading ? <LibraryLoadingState label="发音人加载中…" /> : null}
      {error !== null ? <LibraryErrorState message={error} onRetry={() => void load()} /> : null}

      {!loading && error === null && speakers.length === 0 ? (
        <LibraryEmptyState
          title="还没有发音人"
          hint="录制一段 3-30 秒的清晰人声，或上传本地音频文件，即可克隆属于你的发音人。"
          actionLabel="克隆声音"
          onAction={() => setCloneOpen(true)}
        />
      ) : null}

      {!loading && speakers.length > 0 ? (
        <ul className="flex flex-1 flex-col gap-2 overflow-y-auto px-6 pb-8">
          {speakers.map((speaker) => (
            <li
              key={speaker.assetId}
              className="flex items-center gap-3 rounded-ag-lg bg-[var(--ag-color-surface,#FFFFFF)] px-4 py-3 shadow-[0_1px_2px_rgba(10,27,61,0.08)]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ag-pill bg-[var(--ag-color-primary-subtle,#E8F0FF)] text-[var(--ag-color-primary,#165DFF)]">
                <Mic size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium text-[var(--ag-color-text-primary,#0A1B3D)]">
                    {speaker.name}
                  </p>
                  <span
                    className={cn(
                      'shrink-0 rounded-ag-pill px-1.5 py-0.5 text-[10px] font-medium',
                      speaker.status === 'ready'
                        ? 'bg-[var(--ag-color-success,#00B42A)]/12 text-[var(--ag-color-success,#00B42A)]'
                        : speaker.status === 'failed'
                          ? 'bg-[var(--ag-color-danger,#F53F3F)]/12 text-[var(--ag-color-danger,#F53F3F)]'
                          : 'bg-[var(--ag-color-warning,#FF7D00)]/12 text-[var(--ag-color-warning,#FF7D00)]',
                    )}
                  >
                    {STATUS_LABEL[speaker.status] ?? speaker.status}
                  </span>
                  <span className="shrink-0 text-[10px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                    {speaker.cloneMode === 'upload' ? '文件上传' : '现场录制'}
                  </span>
                </div>
                <p className="truncate text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">
                  {speaker.description ?? '未填写用途'}
                  {speaker.sampleDurationSeconds === undefined
                    ? ''
                    : ` · 参考音频 ${speaker.sampleDurationSeconds.toFixed(1)}s`}
                </p>
                {speaker.status === 'failed' && speaker.lastError !== undefined ? (
                  <p className="flex items-center gap-1 text-[11px] text-[var(--ag-color-danger,#F53F3F)]">
                    <TriangleAlert size={11} />
                    {speaker.lastError}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {isPending(speaker.status) ? (
                  <Loader2 size={14} className="animate-spin text-[var(--ag-color-text-tertiary,#8A97AD)]" />
                ) : null}
                <button
                  type="button"
                  onClick={() => void handlePlay(speaker)}
                  disabled={speaker.sampleDriveUri === undefined}
                  aria-label={`试听${speaker.name}`}
                  className="rounded-ag-pill p-1.5 text-[var(--ag-color-text-secondary,#5B6B88)] hover:bg-[var(--ag-color-surface-muted,#EAF1FB)] disabled:opacity-40"
                >
                  <Play size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(speaker)}
                  disabled={busyId === speaker.assetId}
                  aria-label={`删除${speaker.name}`}
                  className="rounded-ag-pill p-1.5 text-[var(--ag-color-danger,#F53F3F)] hover:bg-[var(--ag-color-danger,#F53F3F)]/10 disabled:opacity-40"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <CloneVoiceDialog
        isOpen={cloneOpen}
        onClose={() => setCloneOpen(false)}
        onCloned={() => {
          void load();
        }}
      />
    </section>
  );
};
