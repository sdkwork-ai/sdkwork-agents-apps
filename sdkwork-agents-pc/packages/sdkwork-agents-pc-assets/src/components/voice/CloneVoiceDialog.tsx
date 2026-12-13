/**
 * Voice clone dialog: record or upload reference audio, capture consent, and
 * start the clone.
 *
 * Authority: `ASSET_SPEC.md` section 7. Both capture modes are first-class: the
 * recording path captures a prompted passage in the browser, the upload path
 * takes a local audio file, and either path uploads to Drive before the voice
 * domain is called. Consent is collected before submission and cannot be
 * bypassed.
 */
import React, { useEffect, useRef, useState } from 'react';
import { CircleStop, Mic, Upload } from 'lucide-react';
import { ModalWrapper, cn, toast } from '@sdkwork/agents-pc-commons';

import { formatAssetsNumber, t } from '../../i18n';
import {
  speakerConsentStatement,
  speakerLibraryService,
  type SpeakerCloneMode,
  type SpeakerCloneResult,
} from '../../services/SpeakerLibraryService';

type CaptureMode = SpeakerCloneMode;

const MIN_SAMPLE_SECONDS = 3;
const MAX_SAMPLE_SECONDS = 30;
const MAX_SAMPLE_BYTES = 16 * 1024 * 1024;

/**
 * Reads a local audio file's duration without creating an object URL.
 * @param file - selected audio file.
 * @returns the duration in seconds, or undefined when the browser cannot decode it.
 */
async function readAudioDurationSeconds(file: File): Promise<number | undefined> {
  try {
    const AudioContextCtor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor === undefined) return undefined;
    const context = new AudioContextCtor();
    try {
      const buffer = await file.arrayBuffer();
      const decoded = await context.decodeAudioData(buffer);
      return decoded.duration;
    } finally {
      await context.close();
    }
  } catch {
    return undefined;
  }
}

export interface CloneVoiceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCloned: (result: SpeakerCloneResult) => void;
}

export const CloneVoiceDialog: React.FC<CloneVoiceDialogProps> = ({
  isOpen,
  onClose,
  onCloned,
}) => {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const [mode, setMode] = useState<CaptureMode>('recording');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [signerName, setSignerName] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [durationSeconds, setDurationSeconds] = useState<number | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      stopTimer();
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      recorderRef.current = null;
      chunksRef.current = [];
      setRecording(false);
      setElapsed(0);
      setAudioFile(null);
      setDurationSeconds(undefined);
      setName('');
      setDescription('');
      setSignerName('');
      setConsentAccepted(false);
      setError(null);
      setMode('recording');
    }
    return () => {
      stopTimer();
    };
  }, [isOpen]);

  function stopTimer() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 0) {
          const file = new File([blob], `voice-clone-${Date.now()}.webm`, {
            type: recorder.mimeType || 'audio/webm',
          });
          setAudioFile(file);
          setDurationSeconds(elapsedRef.current);
        }
      };
      recorderRef.current = recorder;
      elapsedRef.current = 0;
      setElapsed(0);
      recorder.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsed(elapsedRef.current);
        if (elapsedRef.current >= MAX_SAMPLE_SECONDS) stopRecording();
      }, 1000);
    } catch {
      setError(t('agents.assets.voice.error.micDenied'));
    }
  };

  const stopRecording = () => {
    stopTimer();
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    setRecording(false);
  };

  const handlePickFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('audio/')) {
      setError(t('agents.assets.voice.error.audioType'));
      return;
    }
    if (file.size > MAX_SAMPLE_BYTES) {
      setError(t('agents.assets.voice.error.fileTooLarge'));
      return;
    }
    const duration = await readAudioDurationSeconds(file);
    setAudioFile(file);
    setDurationSeconds(duration);
  };

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    const trimmedSigner = signerName.trim();
    if (trimmedName === '') {
      setError(t('agents.assets.voice.error.nameRequired'));
      return;
    }
    if (audioFile === null) {
      setError(mode === 'recording'
        ? t('agents.assets.voice.error.sampleRequiredRecording')
        : t('agents.assets.voice.error.sampleRequiredUpload'));
      return;
    }
    if (durationSeconds !== undefined && durationSeconds < MIN_SAMPLE_SECONDS) {
      setError(t('agents.assets.voice.error.sampleTooShort', {
        seconds: formatAssetsNumber(MIN_SAMPLE_SECONDS),
      }));
      return;
    }
    if (!consentAccepted || trimmedSigner === '') {
      setError(t('agents.assets.voice.error.consentRequired'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await speakerLibraryService.createSpeaker({
        name: trimmedName,
        ...(description.trim() === '' ? {} : { description: description.trim() }),
        audioFile,
        durationSeconds: durationSeconds ?? 0,
        cloneMode: mode,
        consent: {
          accepted: true,
          signerName: trimmedSigner,
          statement: speakerConsentStatement(),
          acceptedAt: new Date().toISOString(),
        },
      });
      toast(t('agents.assets.voice.toast.submitted'), 'success');
      onCloned(result);
      onClose();
    } catch (submitError) {
      const message = submitError instanceof Error
        ? submitError.message
        : t('agents.assets.voice.error.submitFailed');
      setError(message);
      toast(message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      title={t('agents.assets.voice.dialog.title')}
      width="w-[680px]"
      footer={(
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-ag-md px-3 py-1.5 text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)] hover:bg-[var(--ag-color-surface-muted,#EAF1FB)]"
          >
            {t('agents.assets.voice.dialog.cancel')}
          </button>
          <button
            type="button"
            disabled={submitting || recording}
            onClick={() => void handleSubmit()}
            className="rounded-ag-md bg-[var(--ag-color-primary,#165DFF)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--ag-color-primary-hover,#4080FF)] disabled:opacity-60"
          >
            {submitting
              ? t('agents.assets.voice.dialog.submitting')
              : t('agents.assets.voice.dialog.submit')}
          </button>
        </div>
      )}
    >
      <div className="flex max-h-[72vh] flex-col gap-4 overflow-y-auto px-1 pb-1">
        <div className="flex gap-2 rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] p-1">
          {(['recording', 'upload'] as const).map((candidate) => (
            <button
              key={candidate}
              type="button"
              onClick={() => {
                setMode(candidate);
                setAudioFile(null);
                setDurationSeconds(undefined);
                setError(null);
              }}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-ag-sm px-3 py-1.5 text-xs font-medium transition-colors',
                mode === candidate
                  ? 'bg-[var(--ag-color-surface,#FFFFFF)] text-[var(--ag-color-primary,#165DFF)] shadow-sm'
                  : 'text-[var(--ag-color-text-secondary,#5B6B88)]',
              )}
            >
              {candidate === 'recording' ? <Mic size={13} /> : <Upload size={13} />}
              {candidate === 'recording'
                ? t('agents.assets.voice.mode.recording')
                : t('agents.assets.voice.mode.upload')}
            </button>
          ))}
        </div>

        {error !== null ? (
          <p className="rounded-ag-md bg-[var(--ag-color-danger,#F53F3F)]/10 px-3 py-2 text-xs text-[var(--ag-color-danger,#F53F3F)]">
            {error}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">{t('agents.assets.voice.name')}</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('agents.assets.voice.namePlaceholder')}
              className="rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">{t('agents.assets.voice.description')}</span>
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t('agents.assets.voice.descriptionPlaceholder')}
              className="rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
            />
          </label>
        </div>

        <section className="flex flex-col gap-2 rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] p-3">
          <p className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">
            {t('agents.assets.voice.sample.title', {
              min: formatAssetsNumber(MIN_SAMPLE_SECONDS),
              max: formatAssetsNumber(MAX_SAMPLE_SECONDS),
            })}
          </p>
          {mode === 'recording' ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => (recording ? stopRecording() : void startRecording())}
                className={cn(
                  'flex items-center gap-1.5 rounded-ag-md px-3 py-2 text-xs font-medium text-white',
                  recording
                    ? 'bg-[var(--ag-color-danger,#F53F3F)]'
                    : 'bg-[var(--ag-color-primary,#165DFF)] hover:bg-[var(--ag-color-primary-hover,#4080FF)]',
                )}
              >
                {recording ? <CircleStop size={14} /> : <Mic size={14} />}
                {recording
                  ? t('agents.assets.voice.sample.stop')
                  : t('agents.assets.voice.sample.start')}
              </button>
              <span className="font-mono text-sm text-[var(--ag-color-text-primary,#0A1B3D)]">
                {String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}
              </span>
              {audioFile !== null ? (
                <span className="text-xs text-[var(--ag-color-success,#00B42A)]">{t('agents.assets.voice.sample.ready')}</span>
              ) : (
                <span className="text-xs text-[var(--ag-color-text-tertiary,#8A97AD)]">
                  {t('agents.assets.voice.sample.hint')}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-ag-md bg-[var(--ag-color-primary,#165DFF)] px-3 py-2 text-xs font-medium text-white hover:bg-[var(--ag-color-primary-hover,#4080FF)]">
                <Upload size={14} />
                {t('agents.assets.voice.sample.pickFile')}
                <input type="file" accept="audio/*" hidden onChange={(event) => void handlePickFile(event)} />
              </label>
              <span className="truncate text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">
                {audioFile === null
                  ? t('agents.assets.voice.sample.fileHint')
                  : `${audioFile.name}${durationSeconds === undefined
                    ? ''
                    : ` · ${formatAssetsNumber(durationSeconds, { maximumFractionDigits: 1 })}s`}`}
              </span>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-2 rounded-ag-md border border-[var(--ag-color-surface-strong,#DCE8F9)] p-3">
          <p className="text-xs font-medium text-[var(--ag-color-text-primary,#0A1B3D)]">{t('agents.assets.voice.consent.title')}</p>
          <p className="text-[11px] leading-relaxed text-[var(--ag-color-text-secondary,#5B6B88)]">
            {speakerConsentStatement()}
          </p>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">{t('agents.assets.voice.consent.signer')}</span>
            <input
              value={signerName}
              onChange={(event) => setSignerName(event.target.value)}
              placeholder={t('agents.assets.voice.consent.signerPlaceholder')}
              className="rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
            />
          </label>
          <label className="flex items-start gap-2 text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(event) => setConsentAccepted(event.target.checked)}
              className="mt-0.5"
            />
            <span>{t('agents.assets.voice.consent.accept')}</span>
          </label>
        </section>
      </div>
    </ModalWrapper>
  );
};
