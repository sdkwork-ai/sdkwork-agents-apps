import React, { useMemo, useState } from 'react';
import { Bot, Server } from 'lucide-react';
import {
  DriveUploadImage,
  useDriveUploadImageController,
  useDriveUploadImageSnapshot,
} from '@sdkwork/drive-mobile-react-upload-image';
import { toast } from './Toast';
import { agentService } from '../services/AgentService';
import { createAgentAvatarUploadImageService } from '@sdkwork/agents-h5-core/sdk/driveUploadService';
import { ModalWrapper } from './ModalWrapper';
import { DEFAULT_AGENT_CONFIG } from './AgentDefaults';
import { t } from '../copy/mobileAgentTexts';

const AVATAR_UPLOAD_COPY = {
  pickImage: 'agents.mobile.form.avatar.pick',
  replaceImage: 'agents.mobile.form.avatar.replace',
  removeImage: 'agents.mobile.form.avatar.remove',
  retryUpload: 'agents.mobile.form.avatar.retry',
  uploading: 'agents.mobile.form.avatar.uploading',
  uploadFailed: 'agents.mobile.form.avatar.uploadFailed',
} as const;

export const CreateAgentModal: React.FC<{ isOpen: boolean; onClose: () => void; onSuccess: (agentId?: string) => void }> = ({ isOpen, onClose, onSuccess }) => {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [type, setType] = useState<'normal' | 'independent'>('normal');
  const [creating, setCreating] = useState(false);

  // Shared Drive image-upload service for the avatar field, from the declared
  // `agent.avatar` upload intent (DRIVE_SPEC.md section 18).
  const avatarUploadImageService = useMemo(() => createAgentAvatarUploadImageService(), []);
  // The agent does not exist until 下一步 persists it, so every pick stays
  // pending here and uploads with the created agent id (persist-first,
  // section 18.3).
  const avatarController = useDriveUploadImageController({
    service: avatarUploadImageService,
    resolveAppResourceId: () => null,
    onFailed: (failure) => {
      console.error('Avatar Drive upload failed', failure.error);
      toast(
        failure.error.message.trim() || t('agents.mobile.form.avatar.uploadFailedRetry'),
        'error',
      );
    },
  });
  const avatarSnapshot = useDriveUploadImageSnapshot(avatarController);

  // Reset state when modal opens/closes
  React.useEffect(() => {
    if (!isOpen) {
      setName('');
      setDesc('');
      setType('normal');
      avatarController.clear();
    }
  }, [isOpen, avatarController]);

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      title={t('agents.mobile.market.create')}
      width="w-[520px]"
      footer={
        <>
          <button onClick={onClose} className="px-4 py-2 rounded bg-[var(--color-surface-muted,#EAF1FB)] text-[var(--color-text-primary,#0A1B3D)] hover:bg-[var(--color-surface-strong,#DCE8F9)] transition-colors text-sm">{t('agents.mobile.confirm.cancel')}</button>
          <button
            disabled={!name.trim() || creating}
            className={`px-4 py-2 rounded text-white transition-colors text-sm flex items-center gap-1 ${name.trim() && !creating ? 'bg-[var(--color-success,#00B42A)] hover:bg-[var(--color-success,#00B42A)]' : 'bg-[var(--color-success,#00B42A)]/50 cursor-not-allowed'}`}
            onClick={async () => {
              setCreating(true);
              try {
                const createdAgent = await agentService.createAgent({
                  ...DEFAULT_AGENT_CONFIG,
                  name,
                  description: desc,
                  type,
                });
                if (createdAgent.id && avatarSnapshot.hasPending) {
                  // Persist first, upload second, then attach the stable
                  // drive uri to the created agent (section 18.3).
                  const values = await avatarController.uploadPending({
                    appResourceId: createdAgent.id,
                  });
                  const avatarUri = values[values.length - 1]?.uri;
                  if (avatarUri) {
                    await agentService.updateAgent(createdAgent.id, { avatar: avatarUri });
                  }
                }
                toast(t('agents.mobile.create.success', { name }), 'success');
                onSuccess(createdAgent.id);
              } catch (error) {
                toast(t('agents.mobile.create.failed'), 'error');
              } finally {
                setCreating(false);
              }
            }}
          >
            {creating ? t('agents.mobile.create.creating') : t('agents.mobile.create.next')}
          </button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Avatar Upload */}
        <div className="flex flex-col items-center justify-center">
          <DriveUploadImage
            service={avatarUploadImageService}
            controller={avatarController}
            shape="circle"
            sizePx={80}
            copy={{
              pickImage: t(AVATAR_UPLOAD_COPY.pickImage),
              replaceImage: t(AVATAR_UPLOAD_COPY.replaceImage),
              removeImage: t(AVATAR_UPLOAD_COPY.removeImage),
              retryUpload: t(AVATAR_UPLOAD_COPY.retryUpload),
              uploading: t(AVATAR_UPLOAD_COPY.uploading),
              uploadFailed: t(AVATAR_UPLOAD_COPY.uploadFailed),
            }}
          />
        </div>

        {/* Name */}
        <div>
          <label className="block text-sm text-[var(--color-text-secondary,#5B6B88)] mb-1.5">{t('agents.mobile.create.nameLabel')} <span className="text-[var(--color-danger,#F53F3F)]">*</span></label>
          <input 
            type="text" 
            placeholder={t('agents.mobile.create.namePlaceholder')} 
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full bg-[var(--color-input-bg,#EAF1FB)] rounded-lg py-2.5 px-3 text-sm text-[var(--color-text-primary,#0A1B3D)] outline-none transition-colors" 
          />
        </div>

        {/* Type Selection */}
        <div>
          <label className="block text-sm text-[var(--color-text-secondary,#5B6B88)] mb-1.5">{t('agents.mobile.create.typeLabel')}</label>
          <div className="grid grid-cols-2 gap-3">
            <div 
              onClick={() => setType('normal')}
              className={`p-3 rounded-lg  cursor-pointer transition-all flex items-start gap-3 ${
                type === 'normal' ? 'bg-[var(--color-success-bg,#E8FFEF)]' : 'bg-[var(--color-input-bg,#EAF1FB)]'
              }`}
            >
              <div className={`mt-0.5 ${type === 'normal' ? 'text-[var(--color-success,#00B42A)]' : 'text-[var(--color-text-secondary,#5B6B88)]'}`}>
                <Bot size={18} />
              </div>
              <div>
                <div className={`text-sm font-medium mb-0.5 ${type === 'normal' ? 'text-[var(--color-success,#00B42A)]' : 'text-[var(--color-text-primary,#0A1B3D)]'}`}>{t('agents.mobile.create.typeNormal')}</div>
                <div className="text-[11px] text-[var(--color-text-secondary,#5B6B88)] leading-tight">{t('agents.mobile.create.typeNormalDesc')}</div>
              </div>
            </div>
            
            <div 
              onClick={() => setType('independent')}
              className={`p-3 rounded-lg  cursor-pointer transition-all flex items-start gap-3 ${
                type === 'independent' ? 'bg-[var(--color-success-bg,#E8FFEF)]' : 'bg-[var(--color-input-bg,#EAF1FB)]'
              }`}
            >
              <div className={`mt-0.5 ${type === 'independent' ? 'text-[var(--color-success,#00B42A)]' : 'text-[var(--color-text-secondary,#5B6B88)]'}`}>
                <Server size={18} />
              </div>
              <div>
                <div className={`text-sm font-medium mb-0.5 ${type === 'independent' ? 'text-[var(--color-success,#00B42A)]' : 'text-[var(--color-text-primary,#0A1B3D)]'}`}>{t('agents.mobile.create.typeIndependent')}</div>
                <div className="text-[11px] text-[var(--color-text-secondary,#5B6B88)] leading-tight">{t('agents.mobile.create.typeIndependentDesc')}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm text-[var(--color-text-secondary,#5B6B88)] mb-1.5">{t('agents.mobile.form.description')}</label>
          <textarea 
            placeholder={t('agents.mobile.form.description.placeholder')} 
            value={desc}
            onChange={e => setDesc(e.target.value)}
            className="w-full bg-[var(--color-input-bg,#EAF1FB)] rounded-lg py-2.5 px-3 text-sm text-[var(--color-text-primary,#0A1B3D)] outline-none h-20 resize-none custom-scrollbar transition-colors" 
          />
        </div>
      </div>
    </ModalWrapper>
  );
};
