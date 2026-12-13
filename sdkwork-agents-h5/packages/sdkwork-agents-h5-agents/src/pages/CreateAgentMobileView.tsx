import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ChevronRight,
  X,
  Plus,
  Brain,
  SlidersHorizontal,
  Zap,
  Check,
} from 'lucide-react';
import {
  DriveUploadImage,
  useDriveUploadImageController,
  useDriveUploadImageSnapshot,
} from '@sdkwork/drive-mobile-react-upload-image';
import type { DriveUploadImageValue } from '@sdkwork/drive-upload-image-core';
import { cn } from '@sdkwork/agents-h5-commons';
import {
  agentService,
  loadMobileModelCatalog,
  type AgentConfig,
  type ModelCatalogItem,
} from '../services/AgentService';
import { toast } from '../components/Toast';
import { t } from '../copy/mobileAgentTexts';
import { createAgentAvatarUploadImageService } from '@sdkwork/agents-h5-core/sdk/driveUploadService';

const AVATAR_UPLOAD_COPY = {
  pickImage: 'agents.mobile.form.avatar.pick',
  replaceImage: 'agents.mobile.form.avatar.replace',
  removeImage: 'agents.mobile.form.avatar.remove',
  retryUpload: 'agents.mobile.form.avatar.retry',
  uploading: 'agents.mobile.form.avatar.uploading',
  uploadFailed: 'agents.mobile.form.avatar.uploadFailed',
  chooseFromAlbum: 'agents.mobile.form.avatar.chooseAlbum',
  takePhoto: 'agents.mobile.form.avatar.takePhoto',
  cancel: 'agents.mobile.confirm.cancel',
} as const;

/**
 * Maps the persisted avatar string (a `drive://` uri, a legacy display url,
 * or empty) onto the shared component's persist-safe value.
 */
function toAvatarUploadValue(avatar: string): DriveUploadImageValue | null {
  if (!avatar) return null;
  return {
    uri: avatar,
    source: avatar.startsWith('drive://') ? 'drive' : 'external',
  };
}

export interface CreateAgentMobileViewProps {
  /** Agent id to edit; when omitted the view creates a new agent. */
  initialAgentId?: string;
  onBack?: () => void;
  onCreated?: (agent: AgentConfig) => void;
  onUpdated?: (agent: AgentConfig) => void;
  notify?: (message: string, type?: 'info' | 'success' | 'error') => void;
}

const MAX_PROMPT_LENGTH = 32768;
const MAX_DESCRIPTION_LENGTH = 4096;
const MAX_NAME_LENGTH = 255;

const PRESET_TEMPERATURE = 0.7;

export const CreateAgentMobileView: React.FC<CreateAgentMobileViewProps> = ({
  initialAgentId,
  onBack,
  onCreated,
  onUpdated,
  notify = toast,
}) => {
  const isEdit = Boolean(initialAgentId);

  const [loading, setLoading] = useState(isEdit);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [persona, setPersona] = useState('');
  const [avatar, setAvatar] = useState('');
  // Shared Drive image-upload service for the avatar field; built once from
  // the declared `agent.avatar` upload intent (DRIVE_SPEC.md section 18).
  const avatarUploadImageService = useMemo(() => createAgentAvatarUploadImageService(), []);
  // Picks stay pending until 保存/发布 has persisted the agent; the upload
  // then runs with the agent id (persist-first, section 18.3).
  const avatarController = useDriveUploadImageController({
    service: avatarUploadImageService,
    resolveAppResourceId: () => null,
    onFailed: (failure) => {
      console.error('Failed to upload agent avatar', failure.error);
    },
  });
  const avatarSnapshot = useDriveUploadImageSnapshot(avatarController);
  const [model, setModel] = useState('');
  const [modelLabel, setModelLabel] = useState('');
  const [temperature, setTemperature] = useState(PRESET_TEMPERATURE);
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [suggestedPrompts, setSuggestedPrompts] = useState<string[]>([]);
  const [promptDraft, setPromptDraft] = useState('');

  const [modelCatalog, setModelCatalog] = useState<ModelCatalogItem[]>([]);
  const [showModelSheet, setShowModelSheet] = useState(false);
  const [customModel, setCustomModel] = useState('');

  const [saving, setSaving] = useState(false);

  const loadEditAgent = useCallback(async () => {
    if (!initialAgentId) return;
    try {
      const agent = await agentService.getAgent(initialAgentId);
      if (!agent) {
        notify(t('agents.mobile.form.toast.loadFailed'), 'error');
        onBack?.();
        return;
      }
      setName(agent.name);
      setDescription(agent.description ?? '');
      setPersona(agent.systemPrompt ?? '');
      setAvatar(agent.avatar ?? '');
      // Drops leftover pending/error picks; the controlled `value` re-seeds
      // the persisted avatar.
      avatarController.clear();
      setModel(agent.model ?? '');
      setModelLabel(agent.model ?? '');
      setTemperature(agent.temperature ?? PRESET_TEMPERATURE);
      setMemoryEnabled(agent.memoryEnabled ?? true);
      setWelcomeMessage(agent.welcomeMessage ?? '');
      setSuggestedPrompts(agent.suggestedPrompts ?? []);
    } catch (error) {
      console.error('Failed to load agent for edit', error);
      notify(t('agents.mobile.form.toast.loadFailed'), 'error');
      onBack?.();
    } finally {
      setLoading(false);
    }
  }, [avatarController, initialAgentId, notify, onBack]);

  useEffect(() => {
    if (isEdit) {
      void loadEditAgent();
    }
  }, [isEdit, loadEditAgent]);

  useEffect(() => {
    let cancelled = false;
    void loadMobileModelCatalog()
      .then((catalog) => {
        if (cancelled) return;
        setModelCatalog(catalog);
        if (!modelLabel && catalog.length > 0) {
          const preferred =
            catalog.find((item) => item.defaultForEngine) ??
            catalog.find((item) => item.id === 'gpt-4') ??
            catalog[0];
          setModel(preferred.id);
          setModelLabel(preferred.label);
        }
      })
      .catch((error) => {
        console.error('Failed to load model catalog', error);
        if (!cancelled) {
          notify(t('agents.mobile.form.model.loadFailed'), 'error');
        }
      });
    return () => {
      cancelled = true;
    };
    // `modelLabel` seeding must run once; eslint-disable is intentional.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notify]);

  const addSuggestedPrompt = () => {
    const value = promptDraft.trim();
    if (!value) return;
    setSuggestedPrompts((prev) => (prev.includes(value) ? prev : [...prev, value]));
    setPromptDraft('');
  };

  const removeSuggestedPrompt = (index: number) => {
    setSuggestedPrompts((prev) => prev.filter((_, itemIndex) => itemIndex !== index));
  };

  const buildConfig = (): AgentConfig => ({
    name: name.trim(),
    description: description.trim(),
    // A freshly picked avatar is still pending in the upload controller and
    // is uploaded after the agent is persisted (`DRIVE_SPEC.md` section
    // 18.3), so it never travels in the config.
    avatar: avatarSnapshot.hasPending ? undefined : (avatar || undefined),
    type: 'normal',
    systemPrompt: persona.trim() || undefined,
    model: model || undefined,
    temperature,
    memoryEnabled,
    welcomeMessage: welcomeMessage.trim() || undefined,
    suggestedPrompts: suggestedPrompts.length > 0 ? suggestedPrompts : undefined,
  });

  const validate = (): boolean => {
    if (!name.trim()) {
      notify(t('agents.mobile.form.name.required'), 'error');
      return false;
    }
    if (persona.length > MAX_PROMPT_LENGTH) {
      notify(t('agents.mobile.form.toast.promptTooLong'), 'error');
      return false;
    }
    return true;
  };

  const handleSave = async (publish: boolean) => {
    if (saving || !validate()) return;
    setSaving(true);
    try {
      const config = buildConfig();
      let agent: AgentConfig;
      if (isEdit && initialAgentId) {
        agent = await agentService.updateAgent(initialAgentId, config);
      } else {
        agent = await agentService.createAgent(config);
      }
      if (avatarSnapshot.hasPending && agent.id) {
        // Persist first, upload second, then attach the Drive reference
        // (`DRIVE_SPEC.md` section 18.3 draft-then-attach flow).
        try {
          const values = await avatarController.uploadPending({ appResourceId: agent.id });
          const avatarUri = values[values.length - 1]?.uri;
          if (avatarUri) {
            agent = await agentService.updateAgent(agent.id, { avatar: avatarUri });
          }
        } catch (uploadError) {
          console.error('Failed to upload agent avatar', uploadError);
          notify(t('agents.mobile.form.toast.updateFailed'), 'error');
        }
      }
      if (publish && agent.id) {
        try {
          await agentService.publishAgent(agent.id);
          notify(t('agents.mobile.form.toast.published'), 'success');
        } catch (error) {
          console.error('Failed to publish agent', error);
          notify(t('agents.mobile.form.toast.publishFailed'), 'error');
        }
      } else {
        notify(
          isEdit
            ? t('agents.mobile.form.toast.updated')
            : t('agents.mobile.form.toast.created'),
          'success',
        );
      }
      if (isEdit) {
        onUpdated?.(agent);
      } else {
        onCreated?.(agent);
      }
      onBack?.();
    } catch (error) {
      console.error('Failed to save agent', error);
      notify(
        isEdit
          ? t('agents.mobile.form.toast.updateFailed')
          : t('agents.mobile.form.toast.createFailed'),
        'error',
      );
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--color-bg-color,#F4F7FC)] overflow-hidden">
      {/* Header */}
      <header className="h-[56px] shrink-0 flex items-center justify-between px-2 bg-[var(--color-glass-bg,#FFFFFF)] z-10">
        <div className="flex items-center flex-1">
          {onBack && (
            <button
              type="button"
              aria-label={t('agents.mobile.back')}
              onClick={onBack}
              className="w-10 h-10 flex items-center justify-center rounded-full active:bg-[var(--color-surface-muted,#EAF1FB)] transition-colors"
            >
              <ArrowLeft className="w-6 h-6 text-[var(--color-icon-strong,#0A1B3D)]" />
            </button>
          )}
        </div>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-[17px] font-semibold text-[var(--color-text-main,#0A1B3D)]">
          {isEdit ? t('agents.mobile.form.title.edit') : t('agents.mobile.form.title.create')}
        </h1>
        <div className="flex items-center flex-1 justify-end gap-2 pr-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-[14px] font-medium transition-colors',
              saving
                ? 'bg-[var(--color-surface-muted,#EAF1FB)] text-[var(--color-text-secondary,#5B6B88)] cursor-not-allowed'
                : 'bg-[var(--color-primary-blue,#165DFF)] text-white active:bg-[var(--color-primary-pressed,#0E42D2)]',
            )}
          >
            {saving ? t('agents.mobile.form.saving') : t('agents.mobile.form.save')}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(true)}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-[14px] font-medium transition-colors ',
              saving
                ? ' text-[var(--color-text-secondary,#5B6B88)] cursor-not-allowed'
                : '/30 text-[var(--color-primary-blue,#165DFF)] active:bg-[var(--color-primary-blue,#165DFF)]/10',
            )}
          >
            {saving ? t('agents.mobile.form.publishing') : t('agents.mobile.form.publish')}
          </button>
        </div>
      </header>

      {/* Content */}
      {loading ? (
        <div className="flex-1 px-4 pt-4 space-y-3 animate-pulse" aria-busy="true">
          <div className="h-28 rounded-2xl bg-[var(--color-chat-other-bg,#FFFFFF)]" />
          <div className="h-40 rounded-2xl bg-[var(--color-chat-other-bg,#FFFFFF)]" />
          <div className="h-48 rounded-2xl bg-[var(--color-chat-other-bg,#FFFFFF)]" />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 pb-8">
          {/* Basic info */}
          <section className="rounded-2xl bg-[var(--color-chat-other-bg,#FFFFFF)] px-4 py-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[var(--color-text-sub,#5B6B88)]">
                {t('agents.mobile.form.avatar')}
              </span>
              <DriveUploadImage
                service={avatarUploadImageService}
                controller={avatarController}
                value={toAvatarUploadValue(avatar)}
                sources={['album', 'camera']}
                shape="rounded"
                sizePx={64}
                copy={{
                  pickImage: t(AVATAR_UPLOAD_COPY.pickImage),
                  replaceImage: t(AVATAR_UPLOAD_COPY.replaceImage),
                  removeImage: t(AVATAR_UPLOAD_COPY.removeImage),
                  retryUpload: t(AVATAR_UPLOAD_COPY.retryUpload),
                  uploading: t(AVATAR_UPLOAD_COPY.uploading),
                  uploadFailed: t(AVATAR_UPLOAD_COPY.uploadFailed),
                  chooseFromAlbum: t(AVATAR_UPLOAD_COPY.chooseFromAlbum),
                  takePhoto: t(AVATAR_UPLOAD_COPY.takePhoto),
                  cancel: t(AVATAR_UPLOAD_COPY.cancel),
                }}
              />
            </div>

            <FormField label={t('agents.mobile.form.name')}>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={MAX_NAME_LENGTH}
                placeholder={t('agents.mobile.form.name.placeholder')}
                className={inputClassName}
              />
            </FormField>

            <FormField label={t('agents.mobile.form.description')}>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={MAX_DESCRIPTION_LENGTH}
                rows={2}
                placeholder={t('agents.mobile.form.description.placeholder')}
                className={cn(inputClassName, 'resize-none leading-relaxed')}
              />
            </FormField>
          </section>

          {/* Persona */}
          <section className="rounded-2xl bg-[var(--color-chat-other-bg,#FFFFFF)] px-4 py-4">
            <FormField label={t('agents.mobile.form.persona')}>
              <textarea
                value={persona}
                onChange={(event) => setPersona(event.target.value)}
                maxLength={MAX_PROMPT_LENGTH}
                rows={5}
                placeholder={t('agents.mobile.form.persona.placeholder')}
                className={cn(inputClassName, 'resize-none leading-relaxed')}
              />
              <span className="mt-1 block text-right text-[11px] text-[var(--color-text-sub,#5B6B88)]">
                {persona.length}/{MAX_PROMPT_LENGTH}
              </span>
            </FormField>
          </section>

          {/* Config */}
          <section className="rounded-2xl bg-[var(--color-chat-other-bg,#FFFFFF)] px-4 py-1">
            <SettingRow
              icon={<SlidersHorizontal className="w-[18px] h-[18px] text-[var(--color-icon-active,#165DFF)]" />}
              label={t('agents.mobile.form.model')}
              value={modelLabel || t('agents.mobile.form.model.placeholder')}
              onClick={() => setShowModelSheet(true)}
            />

            <div className="py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <SlidersHorizontal className="w-[18px] h-[18px] text-[var(--color-icon-active,#165DFF)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[15px] text-[var(--color-text-main,#0A1B3D)]">
                    {t('agents.mobile.form.temperature')}
                    <span className="ml-1.5 text-[13px] text-[var(--color-text-sub,#5B6B88)]">
                      {temperature.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-sub,#5B6B88)]">
                    {t('agents.mobile.form.temperature.desc')}
                  </p>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={temperature}
                onChange={(event) => setTemperature(Number(event.target.value))}
                className="w-28 accent-[var(--color-primary,#165DFF)]"
                aria-label={t('agents.mobile.form.temperature')}
              />
            </div>

            <SettingRow
              icon={<Brain className="w-[18px] h-[18px] text-[var(--color-icon-active,#165DFF)]" />}
              label={t('agents.mobile.form.memory')}
              description={t('agents.mobile.form.memory.desc')}
              trailing={
                <button
                  type="button"
                  role="switch"
                  aria-checked={memoryEnabled}
                  onClick={() => setMemoryEnabled((prev) => !prev)}
                  className={cn(
                    'relative w-11 h-6 rounded-full transition-colors shrink-0',
                    memoryEnabled ? 'bg-[var(--color-primary-blue,#165DFF)]' : 'bg-[var(--color-surface-strong,#DCE8F9)]',
                  )}
                >
                  <span
                    className={cn(
                      'absolute top-0.5 w-5 h-5 rounded-full bg-white  transition-all',
                      memoryEnabled ? 'left-[22px]' : 'left-0.5',
                    )}
                  />
                </button>
              }
            />
          </section>

          {/* Experience */}
          <section className="rounded-2xl bg-[var(--color-chat-other-bg,#FFFFFF)] px-4 py-4 space-y-4">
            <FormField label={t('agents.mobile.form.welcome')}>
              <input
                value={welcomeMessage}
                onChange={(event) => setWelcomeMessage(event.target.value)}
                maxLength={200}
                placeholder={t('agents.mobile.form.welcome.placeholder')}
                className={inputClassName}
              />
            </FormField>

            <FormField label={t('agents.mobile.form.suggestedPrompts')}>
              {suggestedPrompts.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {suggestedPrompts.map((prompt, index) => (
                    <span
                      key={`${prompt}-${index}`}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary-blue,#165DFF)]/10 text-[var(--color-primary-blue,#165DFF)] px-3 py-1 text-[13px]"
                    >
                      {prompt}
                      <button
                        type="button"
                        aria-label="remove"
                        onClick={() => removeSuggestedPrompt(index)}
                        className="opacity-60 active:opacity-100"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  value={promptDraft}
                  onChange={(event) => setPromptDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      addSuggestedPrompt();
                    }
                  }}
                  maxLength={80}
                  placeholder={t('agents.mobile.form.suggestedPrompts.placeholder')}
                  className={cn(inputClassName, 'flex-1')}
                />
                <button
                  type="button"
                  onClick={addSuggestedPrompt}
                  aria-label={t('agents.mobile.form.suggestedPrompts.add')}
                  className="shrink-0 w-9 h-9 flex items-center justify-center rounded-full bg-[var(--color-primary-blue,#165DFF)]/10 text-[var(--color-primary-blue,#165DFF)] active:bg-[var(--color-primary-blue,#165DFF)]/20 transition-colors"
                >
                  <Plus className="w-4.5 h-4.5" />
                </button>
              </div>
            </FormField>
          </section>
        </div>
      )}

      {/* Model picker bottom sheet */}
      <AnimatePresence>
        {showModelSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-[var(--color-scrim,rgba(10,27,61,0.45))] flex items-end justify-center"
            onClick={() => setShowModelSheet(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="w-full max-w-[420px] rounded-t-2xl bg-[var(--color-chat-other-bg,#FFFFFF)] max-h-[70vh] flex flex-col pb-[env(safe-area-inset-bottom)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex justify-center pt-2.5 pb-1 shrink-0">
                <div className="h-1 w-9 rounded-full bg-[var(--color-surface-strong,#DCE8F9)]" />
              </div>
              <h3 className="px-5 pb-3 pt-1 text-[16px] font-semibold text-[var(--color-text-main,#0A1B3D)] shrink-0">
                {t('agents.mobile.form.model')}
              </h3>
              <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1">
                {modelCatalog.map((item) => {
                  const selected = item.id === model;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setModel(item.id);
                        setModelLabel(item.label);
                        setShowModelSheet(false);
                      }}
                      className={cn(
                        'w-full flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors',
                        selected
                          ? 'bg-[var(--color-primary-blue,#165DFF)]/10'
                          : 'active:bg-[var(--color-surface-muted,#EAF1FB)]',
                      )}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="text-[15px] font-medium text-[var(--color-text-main,#0A1B3D)] truncate">
                          {item.label}
                        </div>
                        {item.description && (
                          <p className="text-[12px] text-[var(--color-text-sub,#5B6B88)] truncate">
                            {item.description}
                          </p>
                        )}
                      </div>
                      {selected && <Check className="w-4.5 h-4.5 text-[var(--color-icon-active,#165DFF)] shrink-0" />}
                    </button>
                  );
                })}
                {modelCatalog.length === 0 && (
                  <p className="px-3 py-4 text-center text-[13px] text-[var(--color-text-sub,#5B6B88)]">
                    {t('agents.mobile.form.model.loadFailed')}
                  </p>
                )}
                <div className="flex items-center gap-2 px-1 pt-2">
                  <Zap className="w-4 h-4 text-[var(--color-icon-default,#5B6B88)] shrink-0" />
                  <input
                    value={customModel}
                    onChange={(event) => setCustomModel(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && customModel.trim()) {
                        setModel(customModel.trim());
                        setModelLabel(customModel.trim());
                        setShowModelSheet(false);
                      }
                    }}
                    placeholder={t('agents.mobile.form.model.custom')}
                    className={cn(inputClassName, 'flex-1')}
                  />
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const inputClassName = cn(
  'w-full rounded-xl bg-[var(--color-surface-muted,#EAF1FB)] px-3.5 py-2.5 text-[15px] text-[var(--color-text-main,#0A1B3D)] placeholder:text-[var(--color-text-secondary,#5B6B88)] outline-none transition-colors focus:bg-[var(--color-surface-color,#FFFFFF)]',
);

const FormField: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => (
  <label className="block">
    <span className="mb-1.5 block text-[13px] font-medium text-[var(--color-text-sub,#5B6B88)]">
      {label}
    </span>
    {children}
  </label>
);

const SettingRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  description?: string;
  value?: string;
  trailing?: React.ReactNode;
  onClick?: () => void;
}> = ({ icon, label, description, value, trailing, onClick }) => (
  <div
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onClick={onClick}
    onKeyDown={(event) => {
      if (onClick && event.key === 'Enter') onClick();
    }}
    className="py-3.5 flex items-center gap-3 min-w-0"
  >
    <span className="shrink-0">{icon}</span>
    <div className="flex-1 min-w-0">
      <div className="text-[15px] text-[var(--color-text-main,#0A1B3D)]">{label}</div>
      {description && (
        <p className="text-[11px] text-[var(--color-text-sub,#5B6B88)]">{description}</p>
      )}
    </div>
    {value !== undefined && (
      <span className="shrink-0 text-[14px] text-[var(--color-text-sub,#5B6B88)] truncate max-w-[140px]">
        {value}
      </span>
    )}
    {trailing}
    {onClick && <ChevronRight className="w-4 h-4 text-[var(--color-icon-strong,#0A1B3D)] shrink-0" />}
  </div>
);
