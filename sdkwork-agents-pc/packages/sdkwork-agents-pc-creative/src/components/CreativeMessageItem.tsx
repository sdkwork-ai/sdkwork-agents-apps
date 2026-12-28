import React from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  FolderCheck,
  Info,
  LayoutGrid,
  RotateCcw,
  Save,
  Sparkles,
  TriangleAlert,
  Trash2,
} from 'lucide-react';
import type { CreativeMessage } from '../types';
import {
  formatCreativeResultExpiry,
  hasUnsavedResults,
  isSavedToAssets,
  readCreativeUnsavedResultExpiry,
} from '../types';
import {
  creativeAudioCaption,
  creativeAudioFamily,
  creativeDisplayLabel,
  creativeMediaFamily,
  creativeModeDefinition,
  creativeModeLabel,
  creativeOperationLabel,
  formatCreativeTime,
  resolveCreativeMedia,
  splitCreativeMedia,
} from '../presentation';
import { translateCreativeText } from '../i18n';
import { GridLayout } from './GridLayout';
import { MasonryLayout } from './MasonryLayout';
import { CarouselLayout } from './CarouselLayout';
import { CreativeAudioList } from './CreativeAudioList';

interface CreativeMessageItemProps {
  message: CreativeMessage;
  layout: 'grid' | 'masonry' | 'carousel';
  carouselIndex: number;
  /** Opens a visual result of this turn (index inside the visual media list). */
  onPreviewMedia: (message: CreativeMessage, index: number) => void;
  onSetCarouselIndex: (index: number) => void;
  onToggleLayout: () => void;
  onSend: (text: string, mode: string, settings?: Record<string, unknown>) => void;
  /** Saves the turn's not-yet-cataloged results into the asset catalog. */
  onSaveToAssets: (message: CreativeMessage) => Promise<void>;
  onDelete: () => void;
}

const ACTION_CLASS =
  'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4080FF]';
const MUTED_ACTION_CLASS =
  `${ACTION_CLASS} text-[var(--ag-color-text-secondary,#5B6B88)] hover:bg-black/5 hover:text-[var(--ag-color-text-primary,#0A1B3D)] dark:hover:bg-white/10 dark:hover:text-gray-100`;

/**
 * One generation reply.
 *
 * The block owns the result, not the prompt: the prompt is rendered once by
 * the user turn, so a reloaded conversation no longer shows the same text as a
 * card title and every state (queued / running / failed / empty / completed)
 * has an explicit, honest presentation.
 */
export const CreativeMessageItem: React.FC<CreativeMessageItemProps> = ({
  message: m,
  layout,
  carouselIndex,
  onPreviewMedia,
  onSetCarouselIndex,
  onToggleLayout,
  onSend,
  onSaveToAssets,
  onDelete,
}) => {
  const [savingAssets, setSavingAssets] = React.useState(false);
  const [detailsOpen, setDetailsOpen] = React.useState(false);

  const media = React.useMemo(() => resolveCreativeMedia(m), [m]);
  const { visual, audio } = React.useMemo(() => splitCreativeMedia(media), [media]);
  const pending = m.stage === 'thinking' || m.stage === 'loading';
  const failed = m.stage === 'failed';
  const modeDefinition = creativeModeDefinition(m.mode, m.operationType);
  const ModeIcon = modeDefinition.icon;
  const modeLabel = creativeModeLabel(m.mode, m.operationType);
  const displayLabel = creativeDisplayLabel(m.mode, m.operationType);
  const operationLabel = creativeOperationLabel(m.operationType);
  const family = creativeMediaFamily(m.mode, m.operationType);
  const audioCaption = creativeAudioCaption(m.mode, m.operationType);
  const audioFamily = creativeAudioFamily(m.mode, m.operationType);
  const timestamp = formatCreativeTime(m.createdAt);
  const prompt = (m.text ?? '').trim();
  const resultExpiry = readCreativeUnsavedResultExpiry(m);

  const handleSaveToAssets = async () => {
    if (savingAssets) return;
    setSavingAssets(true);
    try {
      await onSaveToAssets(m);
    } finally {
      // The parent reports failures (toast); the button must come back either way.
      setSavingAssets(false);
    }
  };

  const renderLayout = () => {
    if (layout === 'masonry') {
      return <MasonryLayout media={visual} onPreview={(index) => onPreviewMedia(m, index)} />;
    }
    if (layout === 'carousel') {
      return (
        <CarouselLayout
          media={visual}
          activeIdx={carouselIndex}
          onSetCarouselIndex={onSetCarouselIndex}
          onPreview={(index) => onPreviewMedia(m, index)}
        />
      );
    }
    return <GridLayout media={visual} onPreview={(index) => onPreviewMedia(m, index)} />;
  };

  return (
    <article className="group/message flex w-full flex-col gap-3 pb-1 animate-in fade-in duration-300">
      {/* Author / model / time line */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] text-[var(--ag-color-text-secondary,#5B6B88)]">
        <span className="flex items-center gap-1 rounded-md bg-[#165DFF]/10 px-1.5 py-0.5 font-medium text-[#0E42D2] dark:bg-[#4080FF]/15 dark:text-[#4080FF]">
          <ModeIcon size={11} />
          {displayLabel}
        </span>
        {m.modelInfo && (
          <span className="font-medium text-[var(--ag-color-text-primary,#0A1B3D)] dark:text-gray-200">
            {m.modelInfo}
          </span>
        )}
        {timestamp && (
          <span className="flex items-center gap-1 text-[var(--ag-color-text-tertiary,#8A97AD)]">
            <Clock size={10} />
            {timestamp}
          </span>
        )}
        <button
          type="button"
          onClick={() => setDetailsOpen((open) => !open)}
          aria-expanded={detailsOpen}
          className="ml-auto flex items-center gap-0.5 rounded px-1 py-0.5 transition-colors hover:bg-black/5 hover:text-[var(--ag-color-text-primary,#0A1B3D)] dark:hover:bg-white/10 dark:hover:text-gray-100"
        >
          <Info size={11} />
          {translateCreativeText('agents.creative.message.details')}
          {detailsOpen ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
        </button>
      </div>

      {detailsOpen && (
        <dl className="grid max-w-[560px] grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-[11px] dark:bg-white/5">
          <dt className="text-[var(--ag-color-text-tertiary,#8A97AD)]">{translateCreativeText('agents.creative.message.mode')}</dt>
          <dd className="text-[var(--ag-color-text-primary,#0A1B3D)] dark:text-gray-200">{modeLabel}</dd>
          {operationLabel && operationLabel !== modeLabel && (
            <>
              <dt className="text-[var(--ag-color-text-tertiary,#8A97AD)]">{translateCreativeText('agents.creative.message.operation')}</dt>
              <dd className="text-[var(--ag-color-text-primary,#0A1B3D)] dark:text-gray-200">
                {operationLabel}
              </dd>
            </>
          )}
          <dt className="text-[var(--ag-color-text-tertiary,#8A97AD)]">{translateCreativeText('agents.creative.message.model')}</dt>
          <dd className="break-all text-[var(--ag-color-text-primary,#0A1B3D)] dark:text-gray-200">
            {m.modelInfo || translateCreativeText('agents.creative.message.modelUnknown')}
          </dd>
          <dt className="text-[var(--ag-color-text-tertiary,#8A97AD)]">{translateCreativeText('agents.creative.message.result')}</dt>
          <dd className="text-[var(--ag-color-text-primary,#0A1B3D)] dark:text-gray-200">
            {pending
              ? (m.stageLabel || translateCreativeText('agents.creative.message.resultGenerating'))
              : failed
                ? translateCreativeText('agents.creative.message.failedTitle')
                : media.length > 0
                  ? translateCreativeText('agents.creative.message.resultCount', { count: media.length })
                  : translateCreativeText('agents.creative.message.resultEmpty')}
          </dd>
          {m.generationId && (
            <>
              <dt className="text-[var(--ag-color-text-tertiary,#8A97AD)]">{translateCreativeText('agents.creative.message.recordId')}</dt>
              <dd className="break-all font-mono text-[var(--ag-color-text-secondary,#5B6B88)]">
                {m.generationId}
              </dd>
            </>
          )}
        </dl>
      )}

      {failed ? (
        /* Terminal failure card: honest state, with a one-click redo */
        <div
          role="alert"
          className="flex w-full flex-col gap-3 rounded-2xl border border-rose-200/70 bg-rose-50/70 p-4 dark:border-rose-500/25 dark:bg-rose-500/10"
        >
          <div className="flex items-start gap-2">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
              <TriangleAlert size={13} />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-rose-700 dark:text-rose-300">
                {m.errorText || translateCreativeText('agents.creative.message.failedTitle')}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-rose-600/80 dark:text-rose-300/80">
                {translateCreativeText('agents.creative.message.failedHint')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {prompt && (
              <button
                type="button"
                onClick={() => onSend(prompt, m.mode || 'image', m.settings)}
                className={`${MUTED_ACTION_CLASS} text-rose-700 hover:bg-rose-100/70 hover:text-rose-800 dark:text-rose-300 dark:hover:bg-rose-500/15 dark:hover:text-rose-200`}
              >
                <RotateCcw size={13} />
                {translateCreativeText('agents.creative.message.regenerate')}
              </button>
            )}
            <button
              type="button"
              onClick={onDelete}
              className={`${MUTED_ACTION_CLASS} text-rose-600/80 hover:bg-rose-100/70 dark:text-rose-300/80 dark:hover:bg-rose-500/15`}
            >
              <Trash2 size={13} />
              {translateCreativeText('agents.creative.message.deleteRecord')}
            </button>
          </div>
        </div>
      ) : pending && family === 'audio' ? (
        /* Audio turns get the compact row they complete into, not a visual
           frame: the pending state now matches the result family. */
        <div className="flex w-full items-center gap-3 rounded-2xl border border-[var(--ag-color-border,#E5EDF9)] bg-[var(--ag-color-surface-muted,#EAF1FB)] px-4 py-3 dark:border-[#26262A] dark:bg-[#202024]">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#165DFF]/10 text-[#165DFF] dark:text-[#4080FF]">
            <ModeIcon size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-[var(--ag-color-text-primary,#0A1B3D)] dark:text-gray-100">
              {m.stageLabel || translateCreativeText('agents.creative.message.resultGenerating')}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--ag-color-text-secondary,#5B6B88)]">
              {m.stage === 'thinking'
                ? translateCreativeText('agents.creative.message.submitted')
                : translateCreativeText('agents.creative.message.eta')}
            </p>
          </div>
          <span className="size-4 shrink-0 animate-spin rounded-full border-2 border-[#4080FF] border-t-transparent" />
        </div>
      ) : pending ? (
        /* Visual progress card: the real stage, not a fabricated percentage */
        <div className="relative flex aspect-[2.39/1] min-h-[200px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl bg-[var(--ag-color-surface-muted,#EAF1FB)] dark:bg-[#202024]">
          {m.previewUrl ? (
            <img
              src={m.previewUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 size-full scale-105 object-cover opacity-25 blur-sm select-none pointer-events-none"
            />
          ) : null}
          {m.stage === 'thinking' ? (
            <div className="relative z-10 flex flex-col items-center gap-2">
              <div className="size-6 shrink-0 animate-spin rounded-full border-2 border-[#4080FF] border-t-transparent" />
              <span className="rounded-md bg-black/30 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-black/40 dark:text-zinc-200">
                {m.stageLabel || translateCreativeText('agents.creative.message.queued')}
              </span>
              <span className="text-[11px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                {translateCreativeText('agents.creative.message.submitted')}
              </span>
            </div>
          ) : (
            <div className="relative z-10 flex size-full flex-col items-center justify-center p-4">
              <div className="absolute left-4 top-4 z-10 flex items-center gap-1 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                <span className="size-1.5 animate-pulse rounded-full bg-[#4080FF]" />
                <span>{m.stageLabel || translateCreativeText('agents.creative.message.resultGenerating')}</span>
              </div>
              <div className="scanner-bar absolute inset-x-0 z-10 h-0.5 bg-[#165DFF]/50" />
              <ModeIcon size={20} className="relative z-10 mb-2 animate-pulse text-zinc-500 dark:text-zinc-300" />
              <span className="relative z-10 text-[11px] font-medium text-[var(--ag-color-text-secondary,#5B6B88)] dark:text-zinc-300">
                {translateCreativeText('agents.creative.message.eta')}
              </span>
              {m.previewUrl ? (
                <span className="relative z-10 mt-1 text-[10px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
                  {translateCreativeText('agents.creative.message.referencePreview')}
                </span>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        /* Completed: results, then actions */
        <div className="flex w-full flex-col gap-2">
          {visual.length > 0 && renderLayout()}
          {audio.length > 0 && (
            <CreativeAudioList items={audio} caption={audioCaption} family={audioFamily} />
          )}
          {media.length === 0 && m.mediaPending && (
            <div className="flex w-full items-center gap-2 rounded-2xl border border-[var(--ag-color-border,#E5EDF9)] bg-[var(--ag-color-surface-muted,#EAF1FB)] px-4 py-3 dark:border-[#26262A] dark:bg-white/5">
              <span className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-[#4080FF] border-t-transparent" />
              <div>
                <p className="text-[13px] font-medium text-[var(--ag-color-text-primary,#0A1B3D)] dark:text-gray-100">
                  {translateCreativeText('agents.creative.message.mediaPendingTitle')}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--ag-color-text-secondary,#5B6B88)]">
                  {translateCreativeText('agents.creative.message.mediaPendingHint')}
                </p>
              </div>
            </div>
          )}
          {media.length === 0 && !m.mediaPending && (
            <div className="flex w-full items-start gap-2 rounded-2xl border border-[var(--ag-color-border,#E5EDF9)] bg-[var(--ag-color-surface-muted,#EAF1FB)] px-4 py-3 dark:border-[#26262A] dark:bg-white/5">
              <Info size={14} className="mt-0.5 shrink-0 text-[var(--ag-color-text-tertiary,#8A97AD)]" />
              <div>
                <p className="text-[13px] font-medium text-[var(--ag-color-text-primary,#0A1B3D)] dark:text-gray-100">
                  {translateCreativeText('agents.creative.message.noResultTitle')}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--ag-color-text-secondary,#5B6B88)]">
                  {translateCreativeText('agents.creative.message.noResultHint')}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1">
            {prompt && (
              <button
                type="button"
                onClick={() => onSend(prompt, m.mode || 'image', m.settings)}
                className={MUTED_ACTION_CLASS}
              >
                <RotateCcw size={13} />
                {translateCreativeText('agents.creative.message.regenerate')}
              </button>
            )}
            {visual.length > 1 && (
              <button type="button" onClick={onToggleLayout} className={MUTED_ACTION_CLASS}>
                <LayoutGrid size={13} />
                {translateCreativeText('agents.creative.message.toggleLayout')}
              </button>
            )}
            {/* Provider URL lifetime: a result that is not saved into assets
                lives on the vendor URL, which expires. Warn before it does. */}
            {resultExpiry && (
              <span
                className={`flex select-none items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                  resultExpiry.state === 'expired'
                    ? 'text-rose-600 dark:text-rose-400'
                    : resultExpiry.state === 'expiring'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-[var(--ag-color-text-secondary,#5B6B88)]'
                }`}
                title={translateCreativeText('agents.creative.message.providerUrlExpiryHint')}
              >
                <Clock size={13} />
                {resultExpiry.state === 'expired'
                  ? translateCreativeText('agents.creative.message.providerUrlExpired')
                  : resultExpiry.state === 'expiring'
                    ? translateCreativeText('agents.creative.message.providerUrlExpiring', {
                        time: formatCreativeResultExpiry(resultExpiry.expiresAt),
                      })
                    : translateCreativeText('agents.creative.message.providerUrlExpires', {
                        time: formatCreativeResultExpiry(resultExpiry.expiresAt),
                      })}
              </span>
            )}
            {/* Asset catalog state: auto-save only happens when the storage
                policy opts in (storage capability + auto-save enabled); the
                button appears for results that still need a manual save. */}
            {isSavedToAssets(m) ? (
              <span
                className="flex select-none items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                title={translateCreativeText('agents.creative.message.savedToAssetsHint')}
              >
                <FolderCheck size={13} />
                {translateCreativeText('agents.creative.message.savedToAssets')}
              </span>
            ) : hasUnsavedResults(m) ? (
              <button
                type="button"
                onClick={handleSaveToAssets}
                disabled={savingAssets}
                className={`${ACTION_CLASS} text-[#165DFF] hover:bg-[#165DFF]/5 hover:text-[#0E42D2] disabled:cursor-default disabled:opacity-60 dark:text-[#4080FF] dark:hover:bg-[#4080FF]/10`}
              >
                <Save size={13} />
                {savingAssets
                  ? translateCreativeText('agents.creative.message.savingToAssets')
                  : translateCreativeText('agents.creative.message.saveToAssets')}
              </button>
            ) : null}
            <button
              type="button"
              onClick={onDelete}
              className={`${MUTED_ACTION_CLASS} text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300`}
            >
              <Trash2 size={13} />
              {translateCreativeText('agents.creative.message.deleteRecord')}
            </button>
          </div>

          {/* Creative suggestions (follow-up prompt hints) */}
          {m.suggestions && m.suggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 select-none py-1.5 text-[11px] font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">
                {translateCreativeText('agents.creative.message.suggestions')}
              </span>
              {m.suggestions.map((suggestion, index) => (
                <button
                  key={`${suggestion}-${index}`}
                  type="button"
                  onClick={() => onSend(suggestion, m.mode || 'agent', m.settings)}
                  className="flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-1.5 text-[11px] text-[var(--ag-color-text-secondary,#5B6B88)] transition-colors hover:bg-[var(--ag-color-surface-strong,#DCE8F9)] hover:text-[var(--ag-color-text-primary,#0A1B3D)] dark:bg-[#26262A] dark:text-zinc-300 dark:hover:bg-[#26262A]"
                >
                  <Sparkles size={10} className="text-[#165DFF] dark:text-[#4080FF]" />
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
};
