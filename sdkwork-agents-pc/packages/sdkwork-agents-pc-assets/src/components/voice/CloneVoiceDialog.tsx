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
      setError('无法访问麦克风，请检查浏览器权限，或改用本地文件上传');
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
      setError('请选择音频文件（MP3 / WAV / M4A / WebM）');
      return;
    }
    if (file.size > MAX_SAMPLE_BYTES) {
      setError('音频文件超过 16 MiB，请先裁剪到 30 秒以内的清晰人声');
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
      setError('请填写发音人名称');
      return;
    }
    if (audioFile === null) {
      setError(mode === 'recording' ? '请先录制参考音频' : '请先选择本地音频文件');
      return;
    }
    if (durationSeconds !== undefined && durationSeconds < MIN_SAMPLE_SECONDS) {
      setError(`参考音频至少 ${MIN_SAMPLE_SECONDS} 秒，请重新录制或选择更长的文件`);
      return;
    }
    if (!consentAccepted || trimmedSigner === '') {
      setError('需要填写授权人姓名并勾选声音授权确认');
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
      toast('声音克隆已提交，训练完成后即可使用', 'success');
      onCloned(result);
      onClose();
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : '声音克隆提交失败';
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
      title="克隆声音"
      width="w-[680px]"
      footer={(
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-ag-md px-3 py-1.5 text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)] hover:bg-[var(--ag-color-surface-muted,#EAF1FB)]"
          >
            取消
          </button>
          <button
            type="button"
            disabled={submitting || recording}
            onClick={() => void handleSubmit()}
            className="rounded-ag-md bg-[var(--ag-color-primary,#165DFF)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--ag-color-primary-hover,#4080FF)] disabled:opacity-60"
          >
            {submitting ? '提交中…' : '开始克隆'}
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
              {candidate === 'recording' ? '现场录制' : '本地文件上传'}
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
            <span className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">发音人名称</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="例如：旁白 · 沉稳男声"
              className="rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">用途说明</span>
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="例如：纪录片旁白"
              className="rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
            />
          </label>
        </div>

        <section className="flex flex-col gap-2 rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] p-3">
          <p className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">
            参考音频（{MIN_SAMPLE_SECONDS}–{MAX_SAMPLE_SECONDS} 秒清晰人声，无背景音乐）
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
                {recording ? '停止录制' : '开始录制'}
              </button>
              <span className="font-mono text-sm text-[var(--ag-color-text-primary,#0A1B3D)]">
                {String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}
              </span>
              {audioFile !== null ? (
                <span className="text-xs text-[var(--ag-color-success,#00B42A)]">已录制，可提交</span>
              ) : (
                <span className="text-xs text-[var(--ag-color-text-tertiary,#8A97AD)]">
                  点击开始，朗读一段自然语句
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-ag-md bg-[var(--ag-color-primary,#165DFF)] px-3 py-2 text-xs font-medium text-white hover:bg-[var(--ag-color-primary-hover,#4080FF)]">
                <Upload size={14} />
                选择音频文件
                <input type="file" accept="audio/*" hidden onChange={(event) => void handlePickFile(event)} />
              </label>
              <span className="truncate text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">
                {audioFile === null
                  ? '支持 MP3 / WAV / M4A / WebM，≤ 16 MiB'
                  : `${audioFile.name}${durationSeconds === undefined ? '' : ` · ${durationSeconds.toFixed(1)}s`}`}
              </span>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-2 rounded-ag-md border border-[var(--ag-color-surface-strong,#DCE8F9)] p-3">
          <p className="text-xs font-medium text-[var(--ag-color-text-primary,#0A1B3D)]">声音授权确认</p>
          <p className="text-[11px] leading-relaxed text-[var(--ag-color-text-secondary,#5B6B88)]">
            {speakerConsentStatement()}
          </p>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs text-[var(--ag-color-text-secondary,#5B6B88)]">授权人姓名</span>
            <input
              value={signerName}
              onChange={(event) => setSignerName(event.target.value)}
              placeholder="与身份证件一致的姓名"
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
            <span>我确认上述授权声明，并知悉克隆声音仅可用于合法用途。</span>
          </label>
        </section>
      </div>
    </ModalWrapper>
  );
};
