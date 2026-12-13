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
  formatAssetsNumber,
  t,
  tAssetsType,
  type AgentsPcAssetsMessageKey,
} from '../../i18n';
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
  labelKey: AgentsPcAssetsMessageKey;
  placeholderKey?: AgentsPcAssetsMessageKey;
  /** `list` renders as a comma-separated trait list. */
  kind?: 'text' | 'list' | 'long';
}

const PROFILE_FIELDS: Record<Exclude<LibraryAssetType, 'voice'>, ProfileFieldConfig[]> = {
  character: [
    {
      key: 'role',
      labelKey: 'agents.assets.editor.field.character.role.label',
      placeholderKey: 'agents.assets.editor.field.character.role.placeholder',
    },
    {
      key: 'gender',
      labelKey: 'agents.assets.editor.field.character.gender.label',
      placeholderKey: 'agents.assets.editor.field.character.gender.placeholder',
    },
    {
      key: 'ageRange',
      labelKey: 'agents.assets.editor.field.character.ageRange.label',
      placeholderKey: 'agents.assets.editor.field.character.ageRange.placeholder',
    },
    {
      key: 'personality',
      labelKey: 'agents.assets.editor.field.character.personality.label',
      kind: 'list',
      placeholderKey: 'agents.assets.editor.field.character.personality.placeholder',
    },
    {
      key: 'appearance',
      labelKey: 'agents.assets.editor.field.character.appearance.label',
      kind: 'long',
      placeholderKey: 'agents.assets.editor.field.character.appearance.placeholder',
    },
    {
      key: 'background',
      labelKey: 'agents.assets.editor.field.character.background.label',
      kind: 'long',
      placeholderKey: 'agents.assets.editor.field.character.background.placeholder',
    },
    {
      key: 'style',
      labelKey: 'agents.assets.editor.field.character.style.label',
      placeholderKey: 'agents.assets.editor.field.character.style.placeholder',
    },
  ],
  prop: [
    {
      key: 'category',
      labelKey: 'agents.assets.editor.field.prop.category.label',
      placeholderKey: 'agents.assets.editor.field.prop.category.placeholder',
    },
    {
      key: 'material',
      labelKey: 'agents.assets.editor.field.prop.material.label',
      placeholderKey: 'agents.assets.editor.field.prop.material.placeholder',
    },
    {
      key: 'dimensions',
      labelKey: 'agents.assets.editor.field.prop.dimensions.label',
      placeholderKey: 'agents.assets.editor.field.prop.dimensions.placeholder',
    },
    {
      key: 'scale',
      labelKey: 'agents.assets.editor.field.prop.scale.label',
      placeholderKey: 'agents.assets.editor.field.prop.scale.placeholder',
    },
    {
      key: 'style',
      labelKey: 'agents.assets.editor.field.prop.style.label',
      placeholderKey: 'agents.assets.editor.field.prop.style.placeholder',
    },
    {
      key: 'story',
      labelKey: 'agents.assets.editor.field.prop.story.label',
      kind: 'long',
      placeholderKey: 'agents.assets.editor.field.prop.story.placeholder',
    },
  ],
  scene: [
    {
      key: 'location',
      labelKey: 'agents.assets.editor.field.scene.location.label',
      placeholderKey: 'agents.assets.editor.field.scene.location.placeholder',
    },
    {
      key: 'timeOfDay',
      labelKey: 'agents.assets.editor.field.scene.timeOfDay.label',
      placeholderKey: 'agents.assets.editor.field.scene.timeOfDay.placeholder',
    },
    {
      key: 'weather',
      labelKey: 'agents.assets.editor.field.scene.weather.label',
      placeholderKey: 'agents.assets.editor.field.scene.weather.placeholder',
    },
    {
      key: 'era',
      labelKey: 'agents.assets.editor.field.scene.era.label',
      placeholderKey: 'agents.assets.editor.field.scene.era.placeholder',
    },
    {
      key: 'mood',
      labelKey: 'agents.assets.editor.field.scene.mood.label',
      placeholderKey: 'agents.assets.editor.field.scene.mood.placeholder',
    },
    {
      key: 'style',
      labelKey: 'agents.assets.editor.field.scene.style.label',
      placeholderKey: 'agents.assets.editor.field.scene.style.placeholder',
    },
  ],
};

/** Single-value slots each type renders as labelled upload tiles. */
const SINGLE_SLOTS: Record<
  Exclude<LibraryAssetType, 'voice'>,
  { role: LibrarySlotRole; labelKey: AgentsPcAssetsMessageKey; hintKey?: AgentsPcAssetsMessageKey }[]
> = {
  character: [
    {
      role: 'face',
      labelKey: 'agents.assets.editor.slot.face',
      hintKey: 'agents.assets.editor.slot.faceHint',
    },
    { role: 'three_view_front', labelKey: 'agents.assets.editor.slot.threeViewFront' },
    { role: 'three_view_side', labelKey: 'agents.assets.editor.slot.threeViewSide' },
    { role: 'three_view_back', labelKey: 'agents.assets.editor.slot.threeViewBack' },
    {
      role: 'cover',
      labelKey: 'agents.assets.editor.slot.cover',
      hintKey: 'agents.assets.editor.slot.coverHintCharacter',
    },
  ],
  prop: [
    { role: 'three_view_front', labelKey: 'agents.assets.editor.slot.threeViewFront' },
    { role: 'three_view_side', labelKey: 'agents.assets.editor.slot.threeViewSide' },
    { role: 'three_view_back', labelKey: 'agents.assets.editor.slot.threeViewBack' },
    { role: 'cover', labelKey: 'agents.assets.editor.slot.cover' },
  ],
  scene: [
    {
      role: 'scene_image',
      labelKey: 'agents.assets.editor.slot.sceneImage',
      hintKey: 'agents.assets.editor.slot.sceneImageHint',
    },
    {
      role: 'cover',
      labelKey: 'agents.assets.editor.slot.cover',
      hintKey: 'agents.assets.editor.slot.coverHintScene',
    },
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
  const typeLabel = tAssetsType(assetType);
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
      setError(t('agents.assets.editor.error.nameRequired'));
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
      toast(
        asset === undefined
          ? t('agents.assets.editor.toast.created', { type: typeLabel })
          : t('agents.assets.editor.toast.updated', { type: typeLabel }),
        'success',
      );
      onSaved(saved);
      onClose();
    } catch (saveError) {
      const message = saveError instanceof Error
        ? saveError.message
        : t('agents.assets.editor.error.saveFailed');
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
      title={asset === undefined
        ? t('agents.assets.editor.title.create', { type: typeLabel })
        : t('agents.assets.editor.title.edit', { type: typeLabel })}
      width="w-[760px]"
      footer={(
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-ag-md px-3 py-1.5 text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)] hover:bg-[var(--ag-color-surface-muted,#EAF1FB)]"
          >
            {t('agents.assets.editor.action.cancel')}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className="rounded-ag-md bg-[var(--ag-color-primary,#165DFF)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--ag-color-primary-hover,#4080FF)] disabled:opacity-60"
          >
            {saving
              ? t('agents.assets.editor.action.saving')
              : t('agents.assets.editor.action.save')}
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
            <span className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">{t('agents.assets.editor.field.name')}</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t('agents.assets.editor.field.namePlaceholder', { type: typeLabel })}
              className="rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm text-[var(--ag-color-text-primary,#0A1B3D)] outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">{t('agents.assets.editor.field.description')}</span>
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t('agents.assets.editor.field.descriptionPlaceholder')}
              className="rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm text-[var(--ag-color-text-primary,#0A1B3D)] outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
            />
          </label>
        </div>

        <section className="flex flex-col gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ag-color-text-tertiary,#8A97AD)]">
            {t('agents.assets.editor.section.references')}
          </h3>
          <div className="flex flex-wrap gap-3">
            {singleSlots.map((slot) => (
              <div key={slot.role} className="w-[calc(25%-0.75rem)] min-w-[120px]">
                <SlotField
                  label={t(slot.labelKey)}
                  {...(slot.hintKey === undefined ? {} : { hint: t(slot.hintKey) })}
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
                {t('agents.assets.editor.section.costumes')}
              </h3>
              <button
                type="button"
                onClick={() => setCostumes((current) => [...current, { label: '', draft: {} }])}
                className="flex items-center gap-1 rounded-ag-md px-2 py-1 text-xs text-[var(--ag-color-primary,#165DFF)] hover:bg-[var(--ag-color-surface-muted,#EAF1FB)]"
              >
                <Plus size={12} />
                {t('agents.assets.editor.costumes.add')}
              </button>
            </div>
            {costumes.length === 0 ? (
              <p className="text-xs text-[var(--ag-color-text-tertiary,#8A97AD)]">
                {t('agents.assets.editor.costumes.empty')}
              </p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {costumes.map((costume, index) => (
                  <div key={`costume-${index}`} className="flex w-[calc(25%-0.75rem)] min-w-[120px] flex-col gap-1">
                    <SlotField
                      label={t('agents.assets.editor.costumes.item', {
                        index: formatAssetsNumber(index + 1),
                      })}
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
                        placeholder={t('agents.assets.editor.costumes.namePlaceholder')}
                        className="min-w-0 flex-1 rounded-ag-sm bg-[var(--ag-color-surface-muted,#EAF1FB)] px-2 py-1 text-[11px] text-[var(--ag-color-text-primary,#0A1B3D)] outline-none"
                      />
                      <button
                        type="button"
                        aria-label={t('agents.assets.editor.costumes.remove', {
                          index: formatAssetsNumber(index + 1),
                        })}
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
            {t('agents.assets.editor.section.profile', { type: typeLabel })}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {fields.map((field) => (
              <label
                key={field.key}
                className={cn('flex flex-col gap-1.5', field.kind === 'long' ? 'col-span-2' : undefined)}
              >
                <span className="text-xs font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">
                  {t(field.labelKey)}
                </span>
                {field.kind === 'long' ? (
                  <textarea
                    value={values[field.key] ?? ''}
                    onChange={(event) => setField(field.key, event.target.value)}
                    placeholder={field.placeholderKey === undefined
                      ? undefined
                      : t(field.placeholderKey)}
                    rows={2}
                    className="resize-none rounded-ag-md bg-[var(--ag-color-surface-muted,#EAF1FB)] px-3 py-2 text-sm text-[var(--ag-color-text-primary,#0A1B3D)] outline-none focus:ring-2 focus:ring-[var(--ag-color-primary,#165DFF)]/30"
                  />
                ) : (
                  <input
                    value={values[field.key] ?? ''}
                    onChange={(event) => setField(field.key, event.target.value)}
                    placeholder={field.placeholderKey === undefined
                      ? undefined
                      : t(field.placeholderKey)}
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
