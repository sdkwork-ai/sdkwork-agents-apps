/**
 * Create/edit dialog for an authored asset library entity.
 *
 * Authority: `ASSET_SPEC.md` sections 5, 6, and 9.2. One dialog per type keeps
 * the profile fields and the slot set honest: the three-view sheet is a labelled
 * group, costumes are an ordered labelled list, and every image field uploads
 * through the Drive uploader.
 */
import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ModalWrapper, cn, toast } from '@sdkwork/agents-pc-commons';

import {
  libraryService,
  libraryUploadResourceId,
  type LibraryAssetInput,
  type LibrarySlotInput,
  type LibrarySlotRole,
} from '../../services/LibraryService';
import type { LibraryAsset, LibraryAssetType, LibrarySlot } from '../../types';
import { SlotField, type SlotDraft } from './SlotField';

interface ProfileFieldConfig {
  key: string;
  label: string;
  placeholder?: string;
  /** `list` renders as a comma-separated trait list. */
  kind?: 'text' | 'list' | 'long';
}

const TYPE_LABEL: Record<Exclude<LibraryAssetType, 'voice'>, string> = {
  character: '角色',
  prop: '道具',
  scene: '场景',
};

const PROFILE_FIELDS: Record<Exclude<LibraryAssetType, 'voice'>, ProfileFieldConfig[]> = {
  character: [
    { key: 'role', label: '角色定位', placeholder: '主角 / 反派 / 配角' },
    { key: 'gender', label: '性别', placeholder: '女 / 男 / 其他' },
    { key: 'ageRange', label: '年龄段', placeholder: '25-35' },
    { key: 'personality', label: '性格特质', kind: 'list', placeholder: '冷静, 果断' },
    { key: 'appearance', label: '外貌特征', kind: 'long', placeholder: '发型、瞳色、体型、标志性特征' },
    { key: 'background', label: '人物背景', kind: 'long', placeholder: '身世、动机、人物关系' },
    { key: 'style', label: '视觉风格', placeholder: '写实国风 / 赛博朋克' },
  ],
  prop: [
    { key: 'category', label: '道具类别', placeholder: '武器 / 载具 / 家具' },
    { key: 'material', label: '主要材质', placeholder: '金属 / 木质 / 织物' },
    { key: 'dimensions', label: '尺寸描述', placeholder: '约 1.2m × 0.3m' },
    { key: 'scale', label: '相对比例', placeholder: '人物高度的一半' },
    { key: 'style', label: '视觉风格', placeholder: '写实国风 / 蒸汽朋克' },
    { key: 'story', label: '叙事意义', kind: 'long', placeholder: '道具在故事中的作用' },
  ],
  scene: [
    { key: 'location', label: '场景地点', placeholder: '江南古镇 / 废弃工厂' },
    { key: 'timeOfDay', label: '时间', placeholder: '清晨 / 夜晚' },
    { key: 'weather', label: '天气氛围', placeholder: '薄雾 / 暴雨' },
    { key: 'era', label: '年代设定', placeholder: '民国 / 近未来' },
    { key: 'mood', label: '情绪基调', placeholder: '温暖 / 压抑' },
    { key: 'style', label: '视觉风格', placeholder: '写实国风 / 胶片质感' },
  ],
};

/** Single-value slots each type renders as labelled upload tiles. */
const SINGLE_SLOTS: Record<Exclude<LibraryAssetType, 'voice'>, { role: LibrarySlotRole; label: string; hint?: string }[]> = {
  character: [
    { role: 'face', label: '人脸图', hint: '正面清晰人脸，用于身份一致性' },
    { role: 'three_view_front', label: '三视图 · 正面' },
    { role: 'three_view_side', label: '三视图 · 侧面' },
    { role: 'three_view_back', label: '三视图 · 背面' },
    { role: 'cover', label: '封面图', hint: '未设置时使用人脸图' },
  ],
  prop: [
    { role: 'three_view_front', label: '三视图 · 正面' },
    { role: 'three_view_side', label: '三视图 · 侧面' },
    { role: 'three_view_back', label: '三视图 · 背面' },
    { role: 'cover', label: '封面图' },
  ],
  scene: [
    { role: 'scene_image', label: '场景主图', hint: '建立镜头，体现环境与氛围' },
    { role: 'cover', label: '封面图', hint: '未设置时使用场景主图' },
  ],
};

function supportsCostumes(assetType: LibraryAssetType): boolean {
  return assetType === 'character';
}

function draftsFromSlots(slots: LibrarySlot[]): Record<string, SlotDraft> {
  const drafts: Record<string, SlotDraft> = {};
  for (const slot of slots) {
    drafts[slot.slot] = { driveNodeId: slot.driveNodeId, driveUri: slot.driveUri };
  }
  return drafts;
}

function fieldValuesFromProfile(
  profile: Record<string, unknown>,
  fields: ProfileFieldConfig[],
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of fields) {
    const raw = profile[field.key];
    if (typeof raw === 'string') values[field.key] = raw;
    else if (Array.isArray(raw)) values[field.key] = raw.filter((entry) => typeof entry === 'string').join(', ');
  }
  return values;
}

export interface EntityEditorDialogProps {
  assetType: Exclude<LibraryAssetType, 'voice'>;
  asset?: LibraryAsset;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (asset: LibraryAsset) => void;
}

export const EntityEditorDialog: React.FC<EntityEditorDialogProps> = ({
  assetType,
  asset,
  isOpen,
  onClose,
  onSaved,
}) => {
  const fields = PROFILE_FIELDS[assetType];
  const singleSlots = SINGLE_SLOTS[assetType];
  const resourceId = useMemo(
    () => libraryUploadResourceId(assetType, asset?.id ?? crypto.randomUUID()),
    [assetType, asset?.id],
  );

  const [title, setTitle] = useState(asset?.title ?? '');
  const [description, setDescription] = useState(asset?.description ?? '');
  const [values, setValues] = useState<Record<string, string>>(() =>
    fieldValuesFromProfile(asset?.profile ?? {}, PROFILE_FIELDS[assetType]),
  );
  const [drafts, setDrafts] = useState<Record<string, SlotDraft>>(() =>
    draftsFromSlots(asset?.slots ?? []),
  );
  const [costumes, setCostumes] = useState<{ label: string; draft: SlotDraft }[]>(() =>
    (asset?.slots ?? [])
      .filter((slot) => slot.slot === 'costume')
      .map((slot) => ({
        label: slot.label ?? '',
        draft: { driveNodeId: slot.driveNodeId, driveUri: slot.driveUri },
      })),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setField = (key: string, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const setDraft = (role: string, next: SlotDraft) => {
    setDrafts((current) => ({ ...current, [role]: next }));
  };

  const handleSubmit = async () => {
    const trimmedTitle = title.trim();
    if (trimmedTitle === '') {
      setError('请填写名称');
      return;
    }
    setSaving(true);
    setError(null);
    const profile: Record<string, unknown> = { ...(asset?.profile ?? {}) };
    for (const field of fields) {
      const raw = values[field.key]?.trim() ?? '';
      if (raw === '') {
        delete profile[field.key];
        continue;
      }
      profile[field.key] = field.kind === 'list'
        ? raw.split(/[,，、]/u).map((entry) => entry.trim()).filter((entry) => entry !== '')
        : raw;
    }
    const slots: LibrarySlotInput[] = [];
    for (const slot of singleSlots) {
      const draft = drafts[slot.role];
      if (draft?.driveNodeId !== undefined) {
        slots.push({ slot: slot.role, driveNodeId: draft.driveNodeId });
      }
    }
    for (const costume of costumes) {
      if (costume.draft.driveNodeId === undefined) continue;
      slots.push({
        slot: 'costume',
        driveNodeId: costume.draft.driveNodeId,
        ...(costume.label.trim() === '' ? {} : { label: costume.label.trim() }),
      });
    }
    const input: LibraryAssetInput = {
      assetType,
      title: trimmedTitle,
      ...(description.trim() === '' ? {} : { description: description.trim() }),
      profile,
      slots,
    };
    try {
      const saved = asset === undefined
        ? await libraryService.createLibraryAsset(input)
        : await libraryService.updateLibraryAsset(asset.id, input);
      toast(asset === undefined ? `${TYPE_LABEL[assetType]}已创建` : `${TYPE_LABEL[assetType]}已更新`, 'success');
      onSaved(saved);
      onClose();
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : '保存失败';
      setError(message);
      toast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      title={asset === undefined ? `新建${TYPE_LABEL[assetType]}` : `编辑${TYPE_LABEL[assetType]}`}
      width="w-[760px]"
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
            disabled={saving}
            onClick={() => void handleSubmit()}
            className="rounded-ag-md bg-[var(--ag-color-primary,#165DFF)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--ag-color-primary-hover,#4080FF)] disabled:opacity-60"
          >
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      )}
    >
      <div className="flex max-h-[72vh] flex-col gap-4 overflow-y-auto px-1 pb-1">
        {error !== null ? (
          <p className="rounded-ag-md bg-[var(--ag-color-danger,#F53F3F)]/10 px-3 py-2 text-xs text-[var(--ag-color-danger,#F53F3F)]">
            {error}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">名称</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={`${TYPE_LABEL[assetType]}名称`}
              className="rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm text-[var(--ag-color-text-primary,#0A1B3D)] outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">简介</span>
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="一句话说明，用于检索与生成提示"
              className="rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm text-[var(--ag-color-text-primary,#0A1B3D)] outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
            />
          </label>
        </div>

        <section className="flex flex-col gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ag-color-text-tertiary,#8A97AD)]">
            图像参考
          </h3>
          <div className="flex flex-wrap gap-3">
            {singleSlots.map((slot) => (
              <div key={slot.role} className="w-[calc(25%-0.75rem)] min-w-[120px]">
                <SlotField
                  label={slot.label}
                  hint={slot.hint}
                  value={drafts[slot.role] ?? {}}
                  resourceId={resourceId}
                  onChange={(next) => setDraft(slot.role, next)}
                />
              </div>
            ))}
          </div>
        </section>

        {supportsCostumes(assetType) ? (
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ag-color-text-tertiary,#8A97AD)]">
                服装
              </h3>
              <button
                type="button"
                onClick={() => setCostumes((current) => [...current, { label: '', draft: {} }])}
                className="flex items-center gap-1 rounded-ag-md px-2 py-1 text-xs text-[var(--ag-color-primary,#165DFF)] hover:bg-[var(--ag-color-surface-muted,#EAF1FB)]"
              >
                <Plus size={12} />
                添加服装
              </button>
            </div>
            {costumes.length === 0 ? (
              <p className="text-xs text-[var(--ag-color-text-tertiary,#8A97AD)]">
                尚未添加服装；服装不影响人脸与三视图。
              </p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {costumes.map((costume, index) => (
                  <div key={`costume-${index}`} className="flex w-[calc(25%-0.75rem)] min-w-[120px] flex-col gap-1">
                    <SlotField
                      label={`服装 ${index + 1}`}
                      value={costume.draft}
                      resourceId={resourceId}
                      onChange={(next) => setCostumes((current) => current.map((entry, entryIndex) =>
                        entryIndex === index ? { ...entry, draft: next } : entry))}
                    />
                    <div className="flex items-center gap-1">
                      <input
                        value={costume.label}
                        onChange={(event) => setCostumes((current) => current.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, label: event.target.value } : entry))}
                        placeholder="服装名称"
                        className="min-w-0 flex-1 rounded-ag-sm bg-[var(--ag-color-surface-muted,#EAF1FB)] px-2 py-1 text-[11px] text-[var(--ag-color-text-primary,#0A1B3D)] outline-none"
                      />
                      <button
                        type="button"
                        aria-label={`移除服装 ${index + 1}`}
                        onClick={() => setCostumes((current) =>
                          current.filter((_entry, entryIndex) => entryIndex !== index))}
                        className="rounded-ag-sm p-1 text-[var(--ag-color-danger,#F53F3F)] hover:bg-[var(--ag-color-danger,#F53F3F)]/10"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : null}

        <section className="flex flex-col gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ag-color-text-tertiary,#8A97AD)]">
            {TYPE_LABEL[assetType]}资料
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {fields.map((field) => (
              <label
                key={field.key}
                className={cn('flex flex-col gap-1.5', field.kind === 'long' ? 'col-span-2' : undefined)}
              >
                <span className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">
                  {field.label}
                </span>
                {field.kind === 'long' ? (
                  <textarea
                    value={values[field.key] ?? ''}
                    onChange={(event) => setField(field.key, event.target.value)}
                    placeholder={field.placeholder}
                    rows={2}
                    className="resize-none rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm text-[var(--ag-color-text-primary,#0A1B3D)] outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
                  />
                ) : (
                  <input
                    value={values[field.key] ?? ''}
                    onChange={(event) => setField(field.key, event.target.value)}
                    placeholder={field.placeholder}
                    className="rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm text-[var(--ag-color-text-primary,#0A1B3D)] outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
                  />
                )}
              </label>
            ))}
          </div>
        </section>
      </div>
    </ModalWrapper>
  );
};
