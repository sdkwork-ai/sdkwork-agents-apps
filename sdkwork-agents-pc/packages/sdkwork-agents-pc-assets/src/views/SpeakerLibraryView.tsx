/**
 * Speaker library panel (我的发音人).
 *
 * Authority: `ASSET_SPEC.md` sections 7 and 9.1. The library lists every cloned
 * or uploaded speaker, mirrors clone state from the voice profile, and keeps a
 * failed speaker visible with its reason. The assets header owns the clone
 * action and the filter; this panel owns listing, polling, preview, and delete.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Mic, Play, Trash2, TriangleAlert } from 'lucide-react';
import { cn, toast } from '@sdkwork/agents-pc-commons';

import { formatAssetsNumber, t, tSpeakerStatus } from '../i18n';
import { matchesAssetQuery } from '../search';
import { libraryService } from '../services/LibraryService';
import {
  isSpeakerLibraryAvailable,
  speakerLibraryService,
  type SpeakerRecord,
} from '../services/SpeakerLibraryService';
import {
  LibraryEmptyState,
  LibraryErrorState,
  LibraryLoadingState,
} from '../components/library/LibraryStates';

const POLL_INTERVAL_MS = 5000;

function isPending(status: string): boolean {
  return status !== 'ready' && status !== 'failed' && status !== 'disabled';
}

export interface SpeakerLibraryViewProps {
  /** Header filter query; a blank query shows every speaker. */
  query: string;
  /**
   * @param visible - speakers the current query leaves visible.
   * @param total - speakers loaded for this library.
   */
  onCountChange: (visible: number, total: number) => void;
}

export const SpeakerLibraryView: React.FC<SpeakerLibraryViewProps> = ({ query, onCountChange }) => {
  const available = useMemo(() => isSpeakerLibraryAvailable(), []);
  const [speakers, setSpeakers] = useState<SpeakerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setSpeakers(await speakerLibraryService.listSpeakers());
    } catch (loadError) {
      setError(loadError instanceof Error
        ? loadError.message
        : t('agents.assets.voice.list.loadFailed'));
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

  const visibleSpeakers = useMemo(
    () => speakers.filter((speaker) =>
      matchesAssetQuery(query, [speaker.name, speaker.description])),
    [query, speakers],
  );

  useEffect(() => {
    onCountChange(visibleSpeakers.length, speakers.length);
  }, [onCountChange, speakers.length, visibleSpeakers.length]);

  const handlePlay = async (speaker: SpeakerRecord) => {
    if (speaker.sampleDriveUri === undefined) {
      toast(t('agents.assets.voice.list.noSample'), 'info');
      return;
    }
    try {
      const url = await libraryService.resolvePreview(speaker.sampleDriveUri);
      await new Audio(url).play();
    } catch {
      toast(t('agents.assets.voice.list.playFailed'), 'error');
    }
  };

  const handleDelete = async (speaker: SpeakerRecord) => {
    if (!window.confirm(t('agents.assets.voice.list.deleteConfirm', { name: speaker.name }))) return;
    setBusyId(speaker.assetId);
    try {
      await speakerLibraryService.deleteSpeaker(speaker);
      setSpeakers((current) => current.filter((entry) => entry.assetId !== speaker.assetId));
      toast(t('agents.assets.voice.list.deleted'), 'success');
    } catch (deleteError) {
      toast(
        deleteError instanceof Error
          ? deleteError.message
          : t('agents.assets.voice.list.deleteFailed'),
        'error',
      );
    } finally {
      setBusyId(null);
    }
  };

  if (!available) {
    return (
      <LibraryEmptyState
        title={t('agents.assets.voice.list.unavailable.title')}
        hint={t('agents.assets.voice.list.unavailable.hint')}
      />
    );
  }

  return (
    <section className="flex flex-1 flex-col overflow-hidden">
      {loading ? <LibraryLoadingState label={t('agents.assets.voice.list.loading')} /> : null}
      {error !== null ? <LibraryErrorState message={error} onRetry={() => void load()} /> : null}

      {!loading && error === null && speakers.length === 0 ? (
        <LibraryEmptyState
          title={t('agents.assets.voice.list.empty.title')}
          hint={t('agents.assets.voice.list.empty.hint')}
        />
      ) : null}

      {!loading && error === null && speakers.length > 0 && visibleSpeakers.length === 0 ? (
        <LibraryEmptyState
          title={t('agents.assets.voice.list.noMatch.title')}
          hint={t('agents.assets.voice.list.noMatch.hint')}
        />
      ) : null}

      {!loading && visibleSpeakers.length > 0 ? (
        <ul className="flex flex-1 flex-col gap-2 overflow-y-auto px-6 pb-8">
          {visibleSpeakers.map((speaker) => (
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
                    {tSpeakerStatus(speaker.status)}
                  </span>
                  <span className="shrink-0 text-[10px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                    {speaker.cloneMode === 'upload'
                      ? t('agents.assets.voice.cloneMode.upload')
                      : t('agents.assets.voice.cloneMode.recording')}
                  </span>
                </div>
                <p className="truncate text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">
                  {speaker.description ?? t('agents.assets.voice.list.noDescription')}
                  {speaker.sampleDurationSeconds === undefined
                    ? ''
                    : t('agents.assets.voice.list.duration', {
                      seconds: formatAssetsNumber(speaker.sampleDurationSeconds, {
                        maximumFractionDigits: 1,
                      }),
                    })}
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
                  aria-label={t('agents.assets.voice.list.play', { name: speaker.name })}
                  className="rounded-ag-pill p-1.5 text-[var(--ag-color-text-secondary,#5B6B88)] hover:bg-[var(--ag-color-surface-muted,#EAF1FB)] disabled:opacity-40"
                >
                  <Play size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(speaker)}
                  disabled={busyId === speaker.assetId}
                  aria-label={t('agents.assets.voice.list.delete', { name: speaker.name })}
                  className="rounded-ag-pill p-1.5 text-[var(--ag-color-danger,#F53F3F)] hover:bg-[var(--ag-color-danger,#F53F3F)]/10 disabled:opacity-40"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};
