/**
 * Speaker library (我的发音人) integration.
 *
 * Authority: `ASSET_SPEC.md` section 7. The voice domain owns clone tasks,
 * consent, and provider voice ids; this service owns the speaker library entry
 * that links a voice profile to its Drive reference audio and keeps the catalog
 * profile's `status` and `providerVoiceId` mirrored from the voice profile.
 */
import { agentsDriveUploadService } from '@sdkwork/agents-pc-core/sdk/driveUploadService';
import {
  getVoiceAppSdkClient,
  isVoiceAppSdkConfigured,
} from '@sdkwork/agents-pc-core/sdk/voiceAppSdkClient';

import type { LibraryAsset } from '../types';
import { t } from '../i18n';
import { libraryService, libraryUploadResourceId, extractNodeId, type LibrarySlotInput } from './LibraryService';

/** Capture path a speaker was cloned from. */
export type SpeakerCloneMode = 'recording' | 'upload';

/** Speaker consent captured before cloning. */
export interface SpeakerConsent {
  accepted: boolean;
  signerName: string;
  statement: string;
  acceptedAt: string;
}

/** One speaker in the library, projected from a `voice` catalog asset. */
export interface SpeakerRecord {
  assetId: string;
  profileId: string;
  name: string;
  description?: string;
  status: string;
  providerVoiceId?: string;
  lastError?: string;
  cloneMode?: SpeakerCloneMode;
  sampleDurationSeconds?: number;
  sampleDriveUri?: string;
  updatedAt: string;
}

/** Result of a clone submission. */
export interface SpeakerCloneResult {
  assetId: string;
  profileId: string;
}

/** Input collected by the clone dialog. */
export interface SpeakerCloneInput {
  name: string;
  description?: string;
  language?: string;
  audioFile: File;
  durationSeconds: number;
  cloneMode: SpeakerCloneMode;
  consent: SpeakerConsent;
}

/** A voice profile as read from the voice domain, with tolerant typing. */
interface VoiceProfileRecord {
  profileId: string;
  name: string;
  description?: string;
  kind: string;
  status: string;
  providerVoiceId?: string;
  lastError?: string;
  sampleDriveUri?: string;
  durationSeconds?: number;
  updatedAt?: string;
  consent?: Record<string, unknown>;
}

/** @returns the canonical consent statement this library presents. */
export function speakerConsentStatement(): string {
  return t('agents.assets.voice.consent.statement');
}

/** @returns whether the voice app SDK is configured for this deployment. */
export function isSpeakerLibraryAvailable(): boolean {
  return isVoiceAppSdkConfigured();
}

function readString(source: Record<string, unknown>, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' && value.trim() !== '') return value;
    if (typeof value === 'number') return String(value);
  }
  return undefined;
}

function readNumber(source: Record<string, unknown>, key: string): number | undefined {
  const value = source[key];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
}

function toVoiceProfile(item: Record<string, unknown>): VoiceProfileRecord | null {
  const profileId = readString(item, ['id', 'profileId', 'profileNo']);
  const name = readString(item, ['name', 'title']);
  if (profileId === undefined || name === undefined) return null;
  const sampleMedia = item.sampleMedia;
  const sampleDriveUri =
    sampleMedia !== null && typeof sampleMedia === 'object'
      ? readString(sampleMedia as Record<string, unknown>, ['uri', 'url'])
      : undefined;
  return {
    profileId,
    name,
    ...(readString(item, ['description']) === undefined
      ? {}
      : { description: readString(item, ['description']) }),
    kind: readString(item, ['kind']) ?? 'cloned',
    status: readString(item, ['status']) ?? 'ready',
    ...(readString(item, ['voiceId', 'providerVoiceId']) === undefined
      ? {}
      : { providerVoiceId: readString(item, ['voiceId', 'providerVoiceId']) }),
    ...(readString(item, ['lastError']) === undefined
      ? {}
      : { lastError: readString(item, ['lastError']) }),
    ...(sampleDriveUri === undefined ? {} : { sampleDriveUri }),
    ...(readNumber(item, 'durationSeconds') === undefined
      ? {}
      : { durationSeconds: readNumber(item, 'durationSeconds') }),
    ...(readString(item, ['updatedAt']) === undefined
      ? {}
      : { updatedAt: readString(item, ['updatedAt']) }),
  };
}

/** @param asset - speaker catalog asset. @returns the projected record. */
function toSpeakerRecord(asset: LibraryAsset): SpeakerRecord {
  const profile = asset.profile;
  const status = typeof profile.status === 'string' ? profile.status : 'ready';
  const cloneMode = profile.cloneMode === 'upload' ? 'upload' : 'recording';
  const sample = asset.slots.find((slot) => slot.slot === 'sample');
  const duration = typeof profile.sampleDurationSeconds === 'number'
    ? profile.sampleDurationSeconds
    : undefined;
  return {
    assetId: asset.id,
    profileId: typeof profile.voiceProfileId === 'string' ? profile.voiceProfileId : '',
    name: asset.title,
    ...(asset.description === undefined ? {} : { description: asset.description }),
    status,
    ...(typeof profile.providerVoiceId === 'string'
      ? { providerVoiceId: profile.providerVoiceId }
      : {}),
    ...(typeof profile.lastError === 'string' ? { lastError: profile.lastError } : {}),
    cloneMode,
    ...(duration === undefined ? {} : { sampleDurationSeconds: duration }),
    ...(sample === undefined ? {} : { sampleDriveUri: sample.driveUri }),
    updatedAt: asset.updatedAt,
  };
}

function isTerminalStatus(status: string): boolean {
  return status === 'ready' || status === 'failed' || status === 'disabled';
}

export class SpeakerLibraryService {
  constructor(
    private readonly getVoiceClient: () => ReturnType<typeof getVoiceAppSdkClient> =
      getVoiceAppSdkClient,
  ) {}

  /** @returns every voice profile visible to the signed-in user. */
  async listVoiceProfiles(): Promise<VoiceProfileRecord[]> {
    const page = await this.getVoiceClient().voice.voiceProfiles.list({ pageSize: 100 });
    const items = page.items ?? [];
    return items
      .map((item) => toVoiceProfile(item))
      .filter((item): item is VoiceProfileRecord => item !== null);
  }

  /**
   * Lists the speaker library and backfills a catalog entry for any voice
   * profile that predates unified assets, so the library is the single view of
   * every cloned or uploaded speaker.
   * @returns speakers ordered by most recent update.
   */
  async listSpeakers(): Promise<SpeakerRecord[]> {
    const [assets, profiles] = await Promise.all([
      libraryService.listLibrary('voice'),
      this.listVoiceProfiles(),
    ]);
    const byProfile = new Map<string, LibraryAsset>();
    for (const asset of assets.items) {
      const profileId = asset.profile.voiceProfileId;
      if (typeof profileId === 'string' && profileId !== '') byProfile.set(profileId, asset);
    }
    for (const profile of profiles) {
      if (profile.kind === 'preset' || byProfile.has(profile.profileId)) continue;
      try {
        const created = await this.backfillSpeaker(profile);
        byProfile.set(profile.profileId, created);
      } catch (error) {
        console.warn('Failed to backfill voice asset for profile', profile.profileId, error);
      }
    }
    return [...byProfile.values()]
      .map(toSpeakerRecord)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  }

  /**
   * Uploads the reference audio, starts the voice clone, and registers the
   * speaker library entry.
   * @param input - validated clone dialog input.
   * @returns the created asset and voice profile ids.
   */
  async createSpeaker(input: SpeakerCloneInput): Promise<SpeakerCloneResult> {
    const resourceId = libraryUploadResourceId('voice', crypto.randomUUID());
    const audio = await agentsDriveUploadService.upload({
      file: input.audioFile,
      purpose: 'agent-creative-audio',
      resourceId,
    });
    const sample = {
      kind: 'audio' as const,
      source: 'drive' as const,
      uri: audio.uri,
      ...(audio.url === undefined ? {} : { url: audio.url }),
      ...(audio.mimeType === undefined ? {} : { mimeType: audio.mimeType }),
      ...(audio.fileName === undefined ? {} : { fileName: audio.fileName }),
      ...(audio.sizeBytes === undefined ? {} : { sizeBytes: audio.sizeBytes }),
    };
    const profile = await this.getVoiceClient().voice.voiceProfiles.create({
      name: input.name,
      ...(input.description === undefined ? {} : { description: input.description }),
      kind: 'cloned',
      samples: [sample],
      durationSeconds: input.durationSeconds,
      consent: {
        accepted: input.consent.accepted,
        signerName: input.consent.signerName,
        statement: input.consent.statement,
        acceptedAt: input.consent.acceptedAt,
      },
    });
    const profileId = readString(profile, ['id', 'profileId', 'profileNo']);
    if (profileId === undefined) {
      throw new Error(t('agents.assets.voice.error.profileIdMissing'));
    }
    const slots: LibrarySlotInput[] = [
      { slot: 'sample', driveNodeId: audio.metadata.driveNodeId ?? extractNodeId(audio.uri) },
    ];
    const asset = await libraryService.createLibraryAsset({
      assetType: 'voice',
      title: input.name,
      ...(input.description === undefined ? {} : { description: input.description }),
      profile: {
        voiceProfileId: profileId,
        kind: 'cloned',
        providerCode: 'elevenlabs',
        status: readString(profile, ['status']) ?? 'training',
        cloneMode: input.cloneMode,
        sampleDurationSeconds: input.durationSeconds,
        ...(input.language === undefined ? {} : { language: input.language }),
        consent: {
          accepted: input.consent.accepted,
          signerName: input.consent.signerName,
          acceptedAt: input.consent.acceptedAt,
        },
      },
      slots,
    });
    return { assetId: asset.id, profileId };
  }

  /**
   * Mirrors the voice profile's current clone state onto the catalog asset.
   * @param speaker - speaker whose state may have moved.
   * @returns the updated speaker, or the input speaker when the state is unchanged.
   */
  async refreshSpeaker(speaker: SpeakerRecord): Promise<SpeakerRecord> {
    if (speaker.profileId === '' || isTerminalStatus(speaker.status)) {
      return speaker;
    }
    const profile = await this.getVoiceClient().voice.voiceProfiles.retrieve(speaker.profileId);
    const status = readString(profile, ['status']) ?? speaker.status;
    const providerVoiceId = readString(profile, ['voiceId', 'providerVoiceId']);
    const lastError = readString(profile, ['lastError']);
    const asset = await libraryService.getLibraryAsset(speaker.assetId);
    const updated = await libraryService.updateLibraryAsset(speaker.assetId, {
      assetType: 'voice',
      title: asset.title,
      ...(asset.description === undefined ? {} : { description: asset.description }),
      profile: {
        ...asset.profile,
        status,
        ...(providerVoiceId === undefined ? {} : { providerVoiceId }),
        ...(lastError === undefined ? {} : { lastError }),
      },
      slots: asset.slots.map((slot) => ({
        slot: slot.slot as LibrarySlotInput['slot'],
        driveNodeId: slot.driveNodeId,
        ...(slot.label === undefined ? {} : { label: slot.label }),
      })),
    });
    return toSpeakerRecord(updated);
  }

  /**
   * Removes the speaker from the library and dismisses its voice profile.
   * @param speaker - speaker to remove.
   */
  async deleteSpeaker(speaker: SpeakerRecord): Promise<void> {
    if (speaker.profileId !== '') {
      try {
        await this.getVoiceClient().voice.voiceProfiles.delete(speaker.profileId);
      } catch (error) {
        console.warn('Failed to delete voice profile; archiving the asset only', error);
      }
    }
    await libraryService.archiveLibraryAsset(speaker.assetId, 'speaker removed from library');
  }

  private async backfillSpeaker(profile: VoiceProfileRecord): Promise<LibraryAsset> {
    const slots: LibrarySlotInput[] = [];
    const driveNodeId = profile.sampleDriveUri === undefined
      ? undefined
      : /^drive:\/\/spaces\/[^/]+\/nodes\/([^/?#]+)$/u.exec(profile.sampleDriveUri)?.[1];
    if (driveNodeId !== undefined) {
      slots.push({ slot: 'sample', driveNodeId: decodeURIComponent(driveNodeId) });
    }
    return libraryService.createLibraryAsset({
      assetType: 'voice',
      title: profile.name,
      ...(profile.description === undefined ? {} : { description: profile.description }),
      profile: {
        voiceProfileId: profile.profileId,
        kind: profile.kind,
        status: profile.status,
        ...(profile.providerVoiceId === undefined
          ? {}
          : { providerVoiceId: profile.providerVoiceId }),
        ...(profile.lastError === undefined ? {} : { lastError: profile.lastError }),
        ...(profile.durationSeconds === undefined
          ? {}
          : { sampleDurationSeconds: profile.durationSeconds }),
      },
      slots,
    });
  }
}

export const speakerLibraryService = new SpeakerLibraryService();
