import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  DriveUploadImage,
  useDriveUploadImageController,
  useDriveUploadImageSnapshot,
} from 'sdkwork-drive-pc-upload-image';
import type {
  DriveUploadImageService,
  DriveUploadImageValue,
} from '@sdkwork/drive-upload-image-core';
import {
  AGENT_ASSIGNABLE_ROLE_CODES,
  normalizeAllowedRoleCodes,
} from '@sdkwork/agents-pc-agent-authoring';

import { toast } from './Toast';
import { t } from '../i18n';

function resolveAvatarUploadCopy() {
  return {
    pickImage: t('agents.editor.basicInfo.avatar.pickImage'),
    replaceImage: t('agents.editor.basicInfo.avatar.replaceImage'),
    removeImage: t('agents.editor.basicInfo.avatar.removeImage'),
    retryUpload: t('agents.editor.basicInfo.avatar.retryUpload'),
    uploading: t('agents.editor.basicInfo.avatar.uploading'),
    uploadFailed: t('agents.editor.basicInfo.avatar.uploadFailed'),
  };
}

/**
 * Chinese labels of the assignable roles.
 *
 * The role *codes* are shared business knowledge
 * (`AGENT_ASSIGNABLE_ROLE_CODES`); labels stay here because this editor renders
 * Chinese copy. A code added to the shared catalog without a label still
 * renders, falling back to the code itself.
 */
const ASSIGNABLE_ROLE_LABEL_KEYS: Record<string, string> = {
  app_user: 'agents.editor.basicInfo.role.app_user',
  org_admin: 'agents.editor.basicInfo.role.org_admin',
  org_assistant: 'agents.editor.basicInfo.role.org_assistant',
  org_auditor: 'agents.editor.basicInfo.role.org_auditor',
  org_finance: 'agents.editor.basicInfo.role.org_finance',
  org_operations: 'agents.editor.basicInfo.role.org_operations',
  platform_system_admin: 'agents.editor.basicInfo.role.platform_system_admin',
  platform_super_admin: 'agents.editor.basicInfo.role.platform_super_admin',
  org_seat_admin: 'agents.editor.basicInfo.role.org_seat_admin',
  org_team_seat_admin: 'agents.editor.basicInfo.role.org_team_seat_admin',
  platform_developer: 'agents.editor.basicInfo.role.platform_developer',
  open_platform_developer: 'agents.editor.basicInfo.role.open_platform_developer',
  platform_ops: 'agents.editor.basicInfo.role.platform_ops',
  platform_finance: 'agents.editor.basicInfo.role.platform_finance',
  platform_content_operator: 'agents.editor.basicInfo.role.platform_content_operator',
  skills_admin_operator: 'agents.editor.basicInfo.role.skills_admin_operator',
  skills_marketplace_user: 'agents.editor.basicInfo.role.skills_marketplace_user',
};

/** Resolves the role labels for the language the host projects right now. */
function resolveAssignableRoles() {
  return AGENT_ASSIGNABLE_ROLE_CODES.map((code) => ({
    code,
    label: ASSIGNABLE_ROLE_LABEL_KEYS[code] ? t(ASSIGNABLE_ROLE_LABEL_KEYS[code]) : code,
  }));
}

/**
 * Maps the modal's persisted avatar string (a `drive://` uri, a legacy
 * display url, or empty) onto the shared component's persist-safe value.
 */
function toAvatarUploadValue(avatar: string): DriveUploadImageValue | null {
  if (!avatar) return null;
  return {
    uri: avatar,
    source: avatar.startsWith('drive://') ? 'drive' : 'external',
  };
}

export interface EditBasicInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialName: string;
  initialDesc: string;
  /** Persisted avatar: a `drive://` uri, a legacy display url, or empty. */
  initialAvatar: string;
  /** IAM role codes allowed to see and run the agent; empty means every role. */
  initialAllowedRoleCodes?: readonly string[];
  /** Shared Drive image-upload service built by the host service layer. */
  avatarService: DriveUploadImageService;
  /**
   * Entity anchor at pick time; a function returning null keeps the picked
   * image pending for the persist-first flow (`DRIVE_SPEC.md` section 18.3).
   */
  avatarAppResourceId?: string | (() => string | null | undefined);
  /**
   * Persists the owning agent and returns its id; called on save when a
   * picked avatar is still pending because no anchor existed at pick time.
   */
  onEnsureAvatarAnchor: () => Promise<string | null>;
  onSave: (
    name: string,
    desc: string,
    avatar: string,
    allowedRoleCodes: string[],
  ) => void;
}

export const EditBasicInfoModal: React.FC<EditBasicInfoModalProps> = ({
  isOpen,
  onClose,
  initialName,
  initialDesc,
  initialAvatar,
  initialAllowedRoleCodes = [],
  avatarService,
  avatarAppResourceId,
  onEnsureAvatarAnchor,
  onSave,
}) => {
  const [tempName, setTempName] = useState(initialName);
  const [tempDesc, setTempDesc] = useState(initialDesc);
  const [tempAvatar, setTempAvatar] = useState(initialAvatar);
  const [tempAllowedRoleCodes, setTempAllowedRoleCodes] = useState<string[]>([
    ...initialAllowedRoleCodes,
  ]);
  const [anchoringAvatar, setAnchoringAvatar] = useState(false);

  const avatarController = useDriveUploadImageController({
    service: avatarService,
    resolveAppResourceId: () =>
      typeof avatarAppResourceId === 'function' ? avatarAppResourceId() : avatarAppResourceId ?? null,
    onFailed: (failure) => {
      console.error('Avatar Drive upload failed', failure.error);
      toast(t('agents.editor.basicInfo.avatarUploadFailed'), 'error');
    },
    onUploaded: (values) => {
      setTempAvatar(values[values.length - 1]?.uri ?? '');
    },
  });
  const avatarSnapshot = useDriveUploadImageSnapshot(avatarController);

  useEffect(() => {
    if (!isOpen) return;
    setTempName(initialName);
    setTempDesc(initialDesc);
    setTempAvatar(initialAvatar);
    setTempAllowedRoleCodes([...initialAllowedRoleCodes]);
    // Drops leftover pending/error picks from an earlier session; the
    // controlled `value` below re-seeds the persisted avatar.
    avatarController.clear();
  }, [isOpen, initialName, initialDesc, initialAvatar, initialAllowedRoleCodes, avatarController]);

  if (!isOpen) return null;

  const assignableRoles = resolveAssignableRoles();

  const handleSave = async (): Promise<void> => {
    if (!tempName.trim() || avatarSnapshot.isUploading || anchoringAvatar) return;
    let avatarForSave = tempAvatar;
    if (avatarSnapshot.hasPending) {
      // The agent did not exist when the image was picked: persist first,
      // upload second, then keep the stable drive uri (section 18.3).
      setAnchoringAvatar(true);
      try {
        const anchor = await onEnsureAvatarAnchor();
        if (!anchor) {
          throw new Error('Persisted Agent id is required for avatar upload.');
        }
        const values = await avatarController.uploadPending({ appResourceId: anchor });
        avatarForSave = values[values.length - 1]?.uri ?? '';
      } catch (error) {
        console.error('Avatar Drive upload failed', error);
        toast(t('agents.editor.basicInfo.avatarUploadFailed'), 'error');
        return;
      } finally {
        setAnchoringAvatar(false);
      }
      }
    onSave(tempName, tempDesc, avatarForSave, normalizeAllowedRoleCodes(tempAllowedRoleCodes));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex w-[480px] flex-col overflow-hidden rounded-xl bg-slate-50 dark:bg-[#202024]"
      >
        <div className="flex items-center justify-between bg-slate-50 dark:bg-[#1B1B1E] p-4">
          <h3 className="font-medium text-slate-800 dark:text-gray-200">{t('agents.editor.basicInfo.modalTitle')}</h3>
        </div>
        <div className="space-y-4 p-6">
          <div className="mb-2 flex flex-col items-center justify-center">
            <DriveUploadImage
              service={avatarService}
              controller={avatarController}
              value={toAvatarUploadValue(tempAvatar)}
              shape="circle"
              sizePx={80}
              copy={resolveAvatarUploadCopy()}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm text-slate-500 dark:text-gray-400">{t('agents.editor.basicInfo.nameLabel')}</label>
            <input
              type="text"
              value={tempName}
              onChange={(event) => setTempName(event.target.value)}
              className="w-full rounded-lg bg-slate-50 dark:bg-[#151517] px-3 py-2.5 text-sm text-slate-800 dark:text-gray-200 outline-none transition-colors"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm text-slate-500 dark:text-gray-400">{t('agents.editor.basicInfo.descriptionLabel')}</label>
            <textarea
              value={tempDesc}
              onChange={(event) => setTempDesc(event.target.value)}
              className="custom-scrollbar h-20 w-full resize-none rounded-lg bg-slate-50 dark:bg-[#151517] px-3 py-2.5 text-sm text-slate-800 dark:text-gray-200 outline-none transition-colors"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm text-slate-500 dark:text-gray-400">
              {t('agents.editor.basicInfo.rolesLabel')}
            </label>
            <div className="grid gap-1.5 rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-[#151517]">
              <label className="flex items-center gap-2 text-sm text-slate-800 dark:text-gray-200">
                <input
                  type="checkbox"
                  checked={tempAllowedRoleCodes.length === 0}
                  onChange={() => setTempAllowedRoleCodes([])}
                />
                <span>{t('agents.editor.basicInfo.allRoles')}</span>
              </label>
              {assignableRoles.map((role) => (
                <label
                  key={role.code}
                  className="flex items-center gap-2 text-sm text-slate-800 dark:text-gray-200"
                >
                  <input
                    type="checkbox"
                    checked={tempAllowedRoleCodes.includes(role.code)}
                    onChange={(event) => {
                      const next = new Set(tempAllowedRoleCodes);
                      if (event.target.checked) {
                        next.add(role.code);
                      } else {
                        next.delete(role.code);
                      }
                      setTempAllowedRoleCodes([...next]);
                    }}
                  />
                  <span>
                    {t('agents.editor.basicInfo.roleOption', { label: role.label, code: role.code })}
                  </span>
                </label>
              ))}
            </div>
          </div>
          </div>
            <div className="flex justify-end gap-2 bg-slate-50 dark:bg-[#1B1B1E] p-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded bg-slate-900/5 dark:bg-white/5 px-4 py-2 text-sm text-slate-700 dark:text-gray-300 hover:bg-slate-900/10 dark:hover:bg-white/10"
          >
            {t('agents.editor.basicInfo.cancel')}
          </button>
          <button
            type="button"
            disabled={!tempName.trim() || avatarSnapshot.isUploading || anchoringAvatar}
            onClick={() => void handleSave()}
            className="rounded bg-[#165DFF] px-4 py-2 text-sm text-white transition-colors hover:bg-[#4080FF] active:bg-[#0E42D2] disabled:bg-[#165DFF]/50"
          >
            {avatarSnapshot.isUploading || anchoringAvatar ? t('agents.editor.basicInfo.uploading') : t('agents.editor.basicInfo.save')}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
