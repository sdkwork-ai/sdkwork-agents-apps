import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Package } from 'lucide-react';
import {
  DriveUploadImage,
  useDriveUploadImageController,
  useDriveUploadImageSnapshot,
} from 'sdkwork-drive-pc-upload-image';
import type { DriveUploadImageValue } from '@sdkwork/drive-upload-image-core';
import {
  agentsDriveUploadService,
  createAgentAvatarUploadImageService,
} from '@sdkwork/agents-pc-core/sdk/driveUploadService';

import { ModalWrapper } from '@sdkwork/agents-pc-commons';
import {
  AGENT_CATEGORY_TAXONOMY,
  type AgentCategoryNode,
} from './agentTaxonomy';
import {
  DEFAULT_LOCAL_AGENT_ENGINE_ID,
  LOCAL_AGENT_ENGINES,
  type LocalAgentEngine,
} from '@sdkwork/agents-pc-core/domain/agentRuntimeCatalog';
import {
  EMPTY_AGENT_BASICS,
  type AgentAvatarSubmission,
  type AgentBasicsDraft,
} from './agentCreationModel';
import { t } from './i18n';

function resolveAvatarUploadCopy() {
  return {
    pickImage: t('agents.authoring.basicInfo.avatar.pickImage'),
    replaceImage: t('agents.authoring.basicInfo.avatar.replaceImage'),
    removeImage: t('agents.authoring.basicInfo.avatar.removeImage'),
    retryUpload: t('agents.authoring.basicInfo.avatar.retryUpload'),
    uploading: t('agents.authoring.basicInfo.avatar.uploading'),
    uploadFailed: t('agents.authoring.basicInfo.avatar.uploadFailed'),
  };
}

export interface AgentBasicInfoDialogProps {
  open: boolean;
  onClose(): void;
  /** Pre-fills the dialog; used when a host reopens creation. */
  initialDraft?: Partial<AgentBasicsDraft>;
  /** Persisted avatar of the agent being reconfigured (`drive://` or legacy URL). */
  initialAvatar?: string;
  /** Professional category tree; defaults to the seeded taxonomy. */
  categories?: readonly AgentCategoryNode[];
  /** Local harness engines; defaults to the platform engine catalog. */
  localEngines?: readonly LocalAgentEngine[];
  title?: string;
  submitLabel?: string;
  submitting?: boolean;
  errorMessage?: string;
  onSubmit(draft: AgentBasicsDraft, avatar: AgentAvatarSubmission): void | Promise<void>;
}

/**
 * Step one of agent creation: basic information and the delivery shape.
 *
 * The dialog knows nothing about transport. It reports the draft and an avatar
 * handle; the flow persists the agent, then uploads a pending avatar against
 * the new id (`DRIVE_SPEC.md` section 18.3 persist-first).
 */
export function AgentBasicInfoDialog({
  open,
  onClose,
  initialDraft,
  initialAvatar = '',
  categories = AGENT_CATEGORY_TAXONOMY,
  localEngines = LOCAL_AGENT_ENGINES,
  title = t('agents.authoring.basicInfo.defaultTitle'),
  submitLabel = t('agents.authoring.basicInfo.submit'),
  submitting = false,
  errorMessage,
  onSubmit,
}: AgentBasicInfoDialogProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [agentKind, setAgentKind] = useState<AgentBasicsDraft['agentKind']>('conversation');
  const [runtimeEngine, setRuntimeEngine] = useState<string>(DEFAULT_LOCAL_AGENT_ENGINE_ID);
  const [validationError, setValidationError] = useState('');
  const [avatarValue, setAvatarValue] = useState<DriveUploadImageValue | null>(null);
  /** A preview resolution must never overwrite a pick the user just made. */
  const avatarTouchedRef = useRef(false);

  const avatarService = useMemo(() => createAgentAvatarUploadImageService(), []);
  const avatarController = useDriveUploadImageController({
    service: avatarService,
    // The agent does not exist yet: every pick stays pending and uploads with
    // the created id after the create call succeeds.
    resolveAppResourceId: () => null,
  });
  const avatarSnapshot = useDriveUploadImageSnapshot(avatarController);

  useEffect(() => {
    if (!open) {
      return;
    }
    const next = { ...EMPTY_AGENT_BASICS, ...initialDraft };
    setName(next.name);
    setDescription(next.description);
    setCategoryId(next.categoryId);
    setAgentKind(next.agentKind);
    setRuntimeEngine(next.runtimeEngine ?? DEFAULT_LOCAL_AGENT_ENGINE_ID);
    setValidationError('');
    avatarTouchedRef.current = false;
    avatarController.clear();
    // The avatar controller is stable for the dialog lifetime; re-running on
    // open is what discards a previous session's pending pick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialAvatar]);

  /**
   * `drive://` avatars are locators, not image URLs. Resolve a short-lived
   * preview for the picker; the persisted value stays untouched because the
   * dialog only writes an avatar that the user picks in this session.
   */
  useEffect(() => {
    if (!open || !initialAvatar) {
      setAvatarValue(null);
      return undefined;
    }
    if (!initialAvatar.startsWith('drive://')) {
      setAvatarValue({ uri: initialAvatar, source: 'external' });
      return undefined;
    }
    let cancelled = false;
    void agentsDriveUploadService
      .resolvePreviewUrl(initialAvatar)
      .then((url) => {
        if (!cancelled && !avatarTouchedRef.current) {
          setAvatarValue({ uri: url, source: 'external' });
        }
      })
      .catch(() => {
        if (!cancelled && !avatarTouchedRef.current) {
          setAvatarValue(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, initialAvatar]);

  if (!open) {
    return null;
  }

  const isLocal = agentKind === 'local-execution';
  const effectiveCategoryId = isLocal ? 'local-execution' : categoryId;

  const submit = async (): Promise<void> => {
    if (!name.trim()) {
      setValidationError(t('agents.authoring.basicInfo.nameRequired'));
      return;
    }
    if (!effectiveCategoryId) {
      setValidationError(t('agents.authoring.basicInfo.categoryRequired'));
      return;
    }
    setValidationError('');
    await onSubmit(
      {
        name: name.trim(),
        description: description.trim(),
        categoryId: effectiveCategoryId,
        agentKind,
        runtimeEngine: isLocal ? runtimeEngine : undefined,
      },
      {
        uri: avatarValue?.uri ?? '',
        hasPending: avatarSnapshot.hasPending,
        uploadPending: async (agentId: string) => {
          const values = await avatarController.uploadPending({ appResourceId: agentId });
          return values[values.length - 1]?.uri;
        },
      },
    );
  };

  return (
    <ModalWrapper
      isOpen={open}
      onClose={onClose}
      title={title}
      width="w-[560px]"
      footer={
        <>
          <button
            className="px-4 py-2 rounded bg-slate-900/5 dark:bg-white/5 text-slate-700 dark:text-gray-300 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors text-sm"
            onClick={onClose}
            type="button"
          >
            {t('agents.authoring.basicInfo.cancel')}
          </button>
          <button
            className="px-4 py-2 rounded bg-[#165DFF] hover:bg-[#4080FF] active:bg-[#0E42D2] text-white transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={submitting || !name.trim() || !effectiveCategoryId}
            onClick={() => void submit()}
            type="button"
          >
            {submitting ? t('agents.authoring.basicInfo.submitting') : submitLabel}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-col items-center justify-center">
          <DriveUploadImage
            controller={avatarController}
            copy={resolveAvatarUploadCopy()}
            onChange={(value) => {
              avatarTouchedRef.current = true;
              setAvatarValue(value);
            }}
            service={avatarService}
            shape="circle"
            sizePx={76}
            value={avatarValue}
          />
        </div>

        <div>
          <label className="block text-sm text-slate-500 dark:text-gray-400 mb-1.5" htmlFor="agent-basic-name">
            {t('agents.authoring.basicInfo.nameLabel')} <span className="text-red-500">*</span>
          </label>
          <input
            className="w-full bg-slate-50 dark:bg-[#151517] rounded-lg py-2.5 px-3 text-sm text-slate-800 dark:text-gray-200 outline-none"
            id="agent-basic-name"
            onChange={(event) => setName(event.target.value)}
            placeholder={t('agents.authoring.basicInfo.namePlaceholder')}
            value={name}
          />
        </div>

        <div>
          <span className="block text-sm text-slate-500 dark:text-gray-400 mb-1.5">{t('agents.authoring.basicInfo.kindLabel')}</span>
          <div className="grid grid-cols-2 gap-3">
            <button
              className={`p-3 rounded-lg text-left transition-all flex items-start gap-3 border ${
                !isLocal
                  ? 'bg-[#165DFF]/10 border-[#165DFF]/40'
                  : 'bg-slate-50 dark:bg-[#151517] border-transparent'
              }`}
              onClick={() => setAgentKind('conversation')}
              type="button"
            >
              <Bot className={isLocal ? 'mt-0.5 text-slate-500' : 'mt-0.5 text-[#165DFF]'} size={18} />
              <span>
                <span className="block text-sm font-medium text-slate-800 dark:text-gray-200">{t('agents.authoring.basicInfo.kind.conversation')}</span>
                <span className="mt-0.5 block text-[11px] leading-tight text-slate-500 dark:text-gray-500">
                  {t('agents.authoring.basicInfo.kind.conversationDesc')}
                </span>
              </span>
            </button>
            <button
              className={`p-3 rounded-lg text-left transition-all flex items-start gap-3 border ${
                isLocal
                  ? 'bg-[#00B42A]/10 border-[#00B42A]/40'
                  : 'bg-slate-50 dark:bg-[#151517] border-transparent'
              }`}
              onClick={() => setAgentKind('local-execution')}
              type="button"
            >
              <Package className={isLocal ? 'mt-0.5 text-[#00B42A]' : 'mt-0.5 text-slate-500'} size={18} />
              <span>
                <span className="block text-sm font-medium text-slate-800 dark:text-gray-200">{t('agents.authoring.basicInfo.kind.local')}</span>
                <span className="mt-0.5 block text-[11px] leading-tight text-slate-500 dark:text-gray-500">
                  {t('agents.authoring.basicInfo.kind.localDesc')}
                </span>
              </span>
            </button>
          </div>
        </div>

        {isLocal ? (
          <div>
            <span className="block text-sm text-slate-500 dark:text-gray-400 mb-1.5">{t('agents.authoring.basicInfo.engineLabel')}</span>
            <select
              className="w-full bg-slate-50 dark:bg-[#151517] rounded-lg py-2.5 px-3 text-sm text-slate-800 dark:text-gray-200 outline-none"
              onChange={(event) => setRuntimeEngine(event.target.value)}
              value={runtimeEngine}
            >
              {localEngines.map((engine) => (
                <option key={engine.id} value={engine.id}>
                  {engine.label} — {engine.description}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-gray-500">
              {t('agents.authoring.basicInfo.runtimeHintPrefix')} <code>harness.agent.runtime.v1</code> {t('agents.authoring.basicInfo.runtimeHintSuffix')}
            </p>
          </div>
        ) : (
          <div>
            <label className="block text-sm text-slate-500 dark:text-gray-400 mb-1.5" htmlFor="agent-basic-category">
              {t('agents.authoring.basicInfo.categoryLabel')} <span className="text-red-500">*</span>
            </label>
            <select
              className="w-full bg-slate-50 dark:bg-[#151517] rounded-lg py-2.5 px-3 text-sm text-slate-800 dark:text-gray-200 outline-none"
              id="agent-basic-category"
              onChange={(event) => setCategoryId(event.target.value)}
              value={categoryId}
            >
              <option value="">{t('agents.authoring.basicInfo.categoryPlaceholder')}</option>
              {categories.map((parent) => (
                <optgroup key={parent.code} label={parent.label}>
                  {parent.children.map((child) => (
                    <option key={child.code} value={child.code}>
                      {child.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-gray-500">
              {t('agents.authoring.basicInfo.categoryHint')}
            </p>
          </div>
        )}

        <div>
          <label className="block text-sm text-slate-500 dark:text-gray-400 mb-1.5" htmlFor="agent-basic-description">
            {t('agents.authoring.basicInfo.descriptionLabel')}
          </label>
          <textarea
            className="w-full bg-slate-50 dark:bg-[#151517] rounded-lg py-2.5 px-3 text-sm text-slate-800 dark:text-gray-200 outline-none h-20 resize-none custom-scrollbar"
            id="agent-basic-description"
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t('agents.authoring.basicInfo.descriptionPlaceholder')}
            value={description}
          />
        </div>

        {validationError || errorMessage ? (
          <div className="text-[12px] leading-relaxed text-amber-600 dark:text-amber-400 bg-amber-500/5 p-2.5 rounded">
            {validationError || errorMessage}
          </div>
        ) : null}
      </div>
    </ModalWrapper>
  );
}
