import { uuid } from "@sdkwork/utils";

import { agentsDriveUploadService } from "./driveUploadService";
import { extractCursorPageInfo } from "./pagination";
import {
  CREATIVE_DEFAULT_OPERATION_BY_MODALITY,
  type CreativeGenerationModality,
  type CreativeGenerationOperationType,
} from "./creationTypes";
import type {
  GenerationModality,
  GenerationPricingEstimate,
  GenerationPricingEstimateRequest,
  GenerationRecord,
  GenerationRecordPage,
  GenerationResult,
  GenerationResultPage,
  SdkworkGenerationsAppClient,
} from "./generationsAppSdkClient";

export type { GenerationRecord } from "./generationsAppSdkClient";
export type {
  CreativeGenerationModality,
  CreativeGenerationOperationType,
} from "./creationTypes";

/**
 * Wire modality for the pricing estimate request. The estimate endpoint uses
 * the generations modality enum; the two video-command surfaces
 * (digital human avatar, action mimicry) ride the `video` modality with their
 * operation type naming the endpoint.
 */
const GENERATION_ESTIMATE_MODALITY: Record<
  CreativeGenerationModality,
  GenerationPricingEstimateRequest["modality"]
> = {
  image: "image",
  video: "video",
  music: "music",
  voice: "voice",
  sound_effects: "sfx",
  digital_human: "video",
  action: "video",
};

/**
 * Credit-estimate request. Field parity with [`GenerationCommandInput`]
 * except `prompt` is optional — a voice estimate without text prices one
 * character as the lower bound.
 */
export interface GenerationCreditEstimateInput {
  modality: CreativeGenerationModality;
  operationType?: CreativeGenerationOperationType;
  prompt?: string;
  model?: string;
  parameters?: Record<string, unknown>;
}

export interface GenerationCommandInput {
  /**
   * Modality carried on the command. Every creation surface (image / video /
   * music / voice / sound effect / digital human / action) has its own modality;
   * an unknown modality is rejected instead of being downgraded to image.
   */
  modality: CreativeGenerationModality;
  /**
   * Client-scoped conversation grouping key. Every command of one multi-turn
   * conversation carries the same value, so the record list can reassemble the
   * conversation after a reload. Opaque to the backend.
   */
  conversationId?: string;
  /**
   * Explicit operation. Omitted operations resolve through
   * `CREATIVE_DEFAULT_OPERATION_BY_MODALITY` for the given modality.
   */
  operationType?: CreativeGenerationOperationType;
  prompt: string;
  model?: string;
  inputAssetIds?: readonly string[];
  parameters?: Record<string, unknown>;
}

/** Result kind a generation produced. `audio` covers music / voice / sound effect. */
export type GenerationMediaKind = "image" | "video" | "audio";

export interface GenerationMediaResult {
  generationResult: GenerationResult;
  kind: GenerationMediaKind;
  url: string;
}

export interface WaitForGenerationOptions {
  intervalMs?: number;
  maxAttempts?: number;
  onStatus?: (record: GenerationRecord) => void;
}

/**
 * Manual save of one generation result into the caller's asset catalog
 * (`sdkwork-assets`). The server auto-saves every finished result; this is the
 * retry path for a result whose auto-save failed or that predates it.
 */
export interface SaveGenerationResultToAssetsInput {
  generationId: string;
  resultId: string;
  collectionId?: string;
  title?: string;
  tags?: readonly string[];
}

type Sleep = (milliseconds: number) => Promise<void>;
type GenerationsClientProvider = () => (
  SdkworkGenerationsAppClient | Promise<SdkworkGenerationsAppClient>
);

const DEFAULT_PAGE_SIZE = 50;
const DEFAULT_POLL_INTERVAL_MS = 1_500;
// Vendor media tasks (Seedance / Kling / Suno) routinely run for minutes; the
// previous 80×1.5s budget declared the generation failed while the vendor was
// still rendering, and the record then surfaced finished on the next reload.
const DEFAULT_POLL_ATTEMPTS = 400;

function defaultSleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function loadGenerationsAppSdkClient(): Promise<SdkworkGenerationsAppClient> {
  const { getGenerationsAppSdkClientWithSession } = await import("./generationsAppSdkClient");
  return getGenerationsAppSdkClientWithSession();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function readString(record: Record<string, unknown>, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return undefined;
}

function inferResultKind(result: GenerationResult): GenerationMediaKind | null {
  const snapshot = isRecord(result.resourceSnapshot) ? result.resourceSnapshot : {};
  const signal = [
    result.resultType,
    readString(snapshot, ["kind", "mediaType", "media_type", "contentType", "content_type"]),
  ].filter(Boolean).join(" ").toLowerCase();
  if (signal.includes("video")) return "video";
  if (signal.includes("image")) return "image";
  // Music / speech / sound-effect results carry `audio` (or the vendor-specific
  // `music` / `sfx` / `voice`) instead of an image or video media type. Without
  // this branch they were dropped from `listMediaResults`, which then made a
  // successful audio generation look like "completed without a renderable
  // media result".
  if (signal.includes("audio") || signal.includes("music") || signal.includes("sfx")
    || signal.includes("sound") || signal.includes("voice") || signal.includes("speech")) {
    return "audio";
  }
  return null;
}

function toGenerationRecordPage(value: unknown): GenerationRecordPage {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    return { items: [] };
  }
  const pageInfo = extractCursorPageInfo(value);
  return {
    items: value.items as GenerationRecord[],
    ...(pageInfo.nextPageToken ? { nextCursor: pageInfo.nextPageToken } : {}),
  };
}

function toGenerationResultPage(value: unknown): GenerationResultPage {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    return { items: [] };
  }
  const pageInfo = extractCursorPageInfo(value);
  return {
    items: value.items as GenerationResult[],
    ...(pageInfo.nextPageToken ? { nextCursor: pageInfo.nextPageToken } : {}),
  };
}

/**
 * Maps already-fetched generation results into renderable media.
 *
 * List responses hydrate every record's `results` inline in one batched
 * backend lookup, so callers resolve media from the record/page response
 * without issuing one results request per record. Drive-backed results still
 * resolve their preview URL lazily from the canonical `drive://` URI.
 */
export async function resolveGenerationMediaResults(
  results: readonly GenerationResult[],
  resolveDrivePreviewUrl: (driveUri: string) => Promise<string>,
): Promise<GenerationMediaResult[]> {
  const media = await Promise.all(results.map(async (result) => {
    const kind = inferResultKind(result);
    if (!kind) return null;
    const snapshot = isRecord(result.resourceSnapshot) ? result.resourceSnapshot : {};
    const directUrl = readString(snapshot, ["url", "publicUrl", "public_url"]);
    if (directUrl) {
      return { generationResult: result, kind, url: directUrl };
    }
    const driveUri = result.driveUri
      ?? readString(snapshot, ["driveUri", "drive_uri", "uri"]);
    if (!driveUri) return null;
    const url = driveUri.startsWith("drive://")
      ? await resolveDrivePreviewUrl(driveUri)
      : driveUri;
    return { generationResult: result, kind, url };
  }));
  return media.filter((item): item is GenerationMediaResult => item !== null);
}

type GenerationsApi = SdkworkGenerationsAppClient["generations"];
type CreateGenerationCommandBody = Parameters<GenerationsApi["images"]["textToImage"]>[0];
type GenerationCommandParams = Parameters<GenerationsApi["images"]["textToImage"]>[1];

type GenerationOperationSender = (
  client: SdkworkGenerationsAppClient,
  body: CreateGenerationCommandBody,
  params: GenerationCommandParams,
) => Promise<GenerationRecord>;

/**
 * One sender per operation. The previous implementation branched on four
 * operation types and forwarded everything else to `images.textToImage`, which
 * turned music / voice / sound-effect / digital-human / action commands into
 * silent image requests.
 */
const GENERATION_OPERATION_SENDERS: Record<CreativeGenerationOperationType, GenerationOperationSender> = {
  text_to_image: (client, body, params) => client.generations.images.textToImage(body, params),
  image_edit: (client, body, params) => client.generations.images.imageEdit(body, params),
  text_to_video: (client, body, params) => client.generations.videos.textToVideo(body, params),
  image_to_video: (client, body, params) => client.generations.videos.imageToVideo(body, params),
  video_extend: (client, body, params) => client.generations.videos.videoExtend(body, params),
  text_to_music: (client, body, params) => client.generations.music.textToMusic(body, params),
  lyrics_to_music: (client, body, params) => client.generations.music.lyricsToMusic(body, params),
  sound_effects: (client, body, params) => client.generations.soundEffects.create(body, params),
  speech: (client, body, params) => client.generations.voice.speech(body, params),
  transcription: (client, body, params) => client.generations.voice.transcription(body, params),
  translation: (client, body, params) => client.generations.voice.translation(body, params),
  avatar: (client, body, params) => client.generations.videos.avatar(body, params),
  motion_mimicry: (client, body, params) =>
    client.generations.videos.motionMimicry(body, params),
};

export class AgentsGenerationsService {
  constructor(
    private readonly getClient: GenerationsClientProvider = loadGenerationsAppSdkClient,
    private readonly resolveDrivePreviewUrl: (driveUri: string) => Promise<string> =
      (driveUri) => agentsDriveUploadService.resolvePreviewUrl(driveUri),
    private readonly sleep: Sleep = defaultSleep,
  ) {}

  /**
   * Estimate the credit consumption of one generation command before it is
   * submitted. The request mirrors `create`'s fields so the backend prices
   * exactly the command the client is about to send. Throws when the
   * endpoint is unavailable (501 on deployments without a pricing engine);
   * callers decide how to degrade the display.
   *
   * The tenant and organization are resolved by the server from the request
   * credential (API_SPEC §10); this client sends no tenant selector and never
   * refuses dispatch because it cannot project one locally.
   */
  async estimateCredits(
    input: GenerationCreditEstimateInput,
  ): Promise<GenerationPricingEstimate> {
    const client = await this.getClient();
    const request: GenerationPricingEstimateRequest = {
      modality: GENERATION_ESTIMATE_MODALITY[input.modality],
      // The pricing contract names the avatar operation `avatar_video`; the
      // creative dispatch vocabulary still calls it `avatar` (creationTypes).
      ...(input.operationType ? { operationType: input.operationType === 'avatar' ? 'avatar_video' : input.operationType } : {}),
      ...(input.model?.trim() ? { model: input.model.trim() } : {}),
      ...(input.parameters ? { parameters: input.parameters } : {}),
      ...(input.prompt?.trim() ? { prompt: input.prompt.trim() } : {}),
    };
    return client.generations.pricing.estimate(request);
  }

  async create(input: GenerationCommandInput): Promise<GenerationRecord> {
    // A prompt is not required for every operation: a digital-human avatar can
    // be driven by an uploaded audio clip, and transcription/translation take
    // an audio locator instead. Let the operation's server-side validator
    // decide whether the caller supplied a supported driver instead of
    // rejecting an audio-only avatar command on the client.
    const prompt = input.prompt.trim();
    // API_SPEC §10.0/§14: tenant/organization are session context, not body
    // fields. The app-api boundary resolves them from the verified credential,
    // so the command carries only business fields and never a tenant selector.
    //
    // A host may project no tenant into this SDK's own session store (the
    // Cloud Router portal injects the generations client and keeps its session
    // on its own surface). That is not a reason to refuse dispatch: a
    // client-side throw before the request is the defect API_SPEC §10 names,
    // and the server answers 40101/40303 for a credential it cannot scope.
    const body = {
      prompt,
      ...(input.conversationId?.trim()
        ? { conversationId: input.conversationId.trim() }
        : {}),
      ...(input.model?.trim() ? { model: input.model.trim() } : {}),
      ...(input.inputAssetIds?.length ? { inputAssetIds: [...input.inputAssetIds] } : {}),
      ...(input.parameters ? { parameters: input.parameters } : {}),
    };
    const params = { idempotencyKey: `agents-generation-${uuid()}` };
    const operationType = input.operationType
      ?? CREATIVE_DEFAULT_OPERATION_BY_MODALITY[input.modality];
    const sender = GENERATION_OPERATION_SENDERS[operationType];
    if (!sender) {
      throw new Error(
        `Unsupported generation operation "${String(operationType)}" for modality "${String(input.modality)}".`,
      );
    }
    const client = await this.getClient();
    return sender(client, body, params);
  }

  async listRecords(input: {
    cursor?: string;
    modality?: GenerationModality;
    pageSize?: number;
    q?: string;
    /** Restrict the page to one conversation grouping key. */
    conversationId?: string;
  } = {}): Promise<GenerationRecordPage> {
    const client = await this.getClient();
    const page = await client.generations.list({
      ...(input.cursor ? { cursor: input.cursor } : {}),
      ...(input.modality ? { modality: input.modality } : {}),
      ...(input.conversationId?.trim()
        ? { conversationId: input.conversationId.trim() }
        : {}),
      pageSize: input.pageSize ?? DEFAULT_PAGE_SIZE,
      ...(input.q?.trim() ? { q: input.q.trim() } : {}),
    });
    return toGenerationRecordPage(page);
  }

  async listResults(generationId: string): Promise<GenerationResultPage> {
    const client = await this.getClient();
    const page = await client.generations.results.list(generationId, {
      pageSize: DEFAULT_PAGE_SIZE,
    });
    return toGenerationResultPage(page);
  }

  /**
   * Resolves renderable media from the results hydrated inline on a list item.
   *
   * This is a pure mapping of the record's `results` array; it makes no
   * per-record request. Only a Drive-backed result resolves a preview URL.
   */
  async mediaResultsFromRecord(
    record: Pick<GenerationRecord, "results">,
  ): Promise<GenerationMediaResult[]> {
    return resolveGenerationMediaResults(record.results ?? [], this.resolveDrivePreviewUrl);
  }

  async listMediaResults(generationId: string): Promise<GenerationMediaResult[]> {
    const page = await this.listResults(generationId);
    return resolveGenerationMediaResults(page.items, this.resolveDrivePreviewUrl);
  }

  async waitForCompletion(
    initialRecord: GenerationRecord,
    options: WaitForGenerationOptions = {},
  ): Promise<GenerationRecord> {
    let record = initialRecord;
    const maxAttempts = options.maxAttempts ?? DEFAULT_POLL_ATTEMPTS;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      options.onStatus?.(record);
      if (record.status === "succeeded") return record;
      if (record.status === "failed" || record.status === "canceled") {
        throw new Error(`Generation ${record.status}.`);
      }
      await this.sleep(options.intervalMs ?? DEFAULT_POLL_INTERVAL_MS);
      const client = await this.getClient();
      record = await client.generations.retrieve(record.id);
    }
    throw new Error("Generation did not complete before the polling deadline.");
  }

  /**
   * Save one result into the caller's asset catalog and return the updated
   * result (carrying `assetId`). The contract requires an `Idempotency-Key`;
   * the key is minted per call so a deliberate re-save is never swallowed by a
   * replayed earlier response.
   */
  async saveToAssets(
    input: SaveGenerationResultToAssetsInput,
  ): Promise<GenerationResult> {
    const generationId = input.generationId.trim();
    const resultId = input.resultId.trim();
    if (!generationId || !resultId) {
      throw new Error("A generation id and a result id are required to save to assets.");
    }
    const client = await this.getClient();
    return client.generations.results.saveToAssets(
      generationId,
      resultId,
      {
        ...(input.collectionId?.trim()
          ? { collectionId: input.collectionId.trim() }
          : {}),
        ...(input.title?.trim() ? { title: input.title.trim() } : {}),
        ...(input.tags?.length ? { tags: [...input.tags] } : {}),
      },
      { idempotencyKey: `agents-generation-save-${uuid()}` },
    );
  }

  /**
   * Reads the caller's automatic Drive sync preference.
   *
   * Generated media stays remote (provider URL + expiry) by default; when the
   * caller switched auto-save on and the storage-center policy grants Drive
   * delivery, completed results are copied into SDKWork Drive automatically.
   */
  async getAutoSaveToDrive(): Promise<boolean> {
    const client = await this.getClient();
    const preference = await client.generations.storagePreferences.retrieve();
    return preference.autoSaveToDrive;
  }

  /** Switches automatic Drive sync of generated media on or off for the caller. */
  async setAutoSaveToDrive(enabled: boolean): Promise<boolean> {
    const client = await this.getClient();
    const preference = await client.generations.storagePreferences.update({
      autoSaveToDrive: enabled,
    });
    return preference.autoSaveToDrive;
  }
}

export const agentsGenerationsService = new AgentsGenerationsService();
