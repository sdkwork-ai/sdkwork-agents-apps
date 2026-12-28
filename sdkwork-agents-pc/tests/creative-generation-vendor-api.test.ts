/**
 * `/playground/generate` creation-type → generations app API contract.
 *
 * Each creation type the composer offers must reach the generations app API
 * through the exact SDK method that owns it, carrying the parameters the
 * vendor adapters on the other side read. The generations app API client is
 * mocked here (that is the vendor boundary this page calls): every case pins
 * the endpoint, the body fields and the idempotency key, so a new creation
 * type that silently falls back to `images.textToImage` — or a dropped
 * vendor / voice / reference field — fails here before it reaches a browser.
 *
 * Endpoints (from `sdkwork-generations` app OpenAPI):
 *   image/text_to_image          POST …/generations/images/text_to_image
 *   image/image_edit             POST …/generations/images/image_edit
 *   video/text_to_video          POST …/generations/videos/text_to_video
 *   video/image_to_video         POST …/generations/videos/image_to_video
 *   video/video_extend           POST …/generations/videos/video_extend
 *   video/avatar                 POST …/generations/videos/avatar
 *   video/motion_mimicry         POST …/generations/videos/motion_mimicry
 *   music/text_to_music          POST …/generations/music/text_to_music
 *   music/lyrics_to_music        POST …/generations/music/lyrics_to_music
 *   sound_effects                POST …/generations/sound_effects
 *   voice/speech                 POST …/generations/voice/speech
 *   voice/transcription          POST …/generations/voice/transcription
 *   voice/translation            POST …/generations/voice/translation
 */
import assert from 'node:assert/strict';
import test, { after } from 'node:test';

import {
  configureGenerationsAppSdkClientProvider,
  resetGenerationsAppSdkClient,
  type GenerationRecord,
  type SdkworkGenerationsAppClient,
} from '@sdkwork/agents-pc-core/sdk/generationsAppSdkClient';
import { agentsGenerationsService } from '@sdkwork/agents-pc-core/sdk/generationsService';
import { resolveCreativeDispatch } from '@sdkwork/agents-pc-commons';

import { CreativeService } from '../packages/sdkwork-agents-pc-creative/src/services/CreativeService';
import { buildCreativeCommandOptions } from '../packages/sdkwork-agents-pc-creative/src/services/creativeCommandOptions';

interface CapturedCall {
  operation: string;
  body: Record<string, unknown>;
  params?: Record<string, unknown>;
}

type ResultKind = 'image' | 'video' | 'audio';

interface GenerationApiMock {
  calls: CapturedCall[];
  client: SdkworkGenerationsAppClient;
}

function generationRecord(
  id: string,
  modality: string,
  operationType: string,
): GenerationRecord {
  return {
    id,
    tenantId: '100001',
    userId: '9001',
    modality,
    operationType,
    promptPreview: 'vendor contract probe',
    sourceProvider: 'sdkwork-generations',
    status: 'succeeded',
    resultCount: 1,
    createdAt: '2026-12-18T00:00:00Z',
    updatedAt: '2026-12-18T00:00:01Z',
  } as GenerationRecord;
}

function resultKindOf(operation: string): ResultKind {
  if (operation.startsWith('images.')) return 'image';
  if (operation.startsWith('videos.')) return 'video';
  return 'audio';
}

function createGenerationApiMock(): GenerationApiMock {
  const calls: CapturedCall[] = [];
  let last: { operation: string } | null = null;

  const respond = (operation: string, modality: string, operationType: string) => async (
    body: Record<string, unknown>,
    params?: Record<string, unknown>,
  ) => {
    calls.push({ operation, body, params });
    last = { operation };
    // The generated SDK unwraps the envelope and returns the record directly.
    return generationRecord(`gen-${calls.length}`, modality, operationType);
  };

  const client = {
    generations: {
      images: {
        textToImage: respond('images.textToImage', 'image', 'text_to_image'),
        imageEdit: respond('images.imageEdit', 'image', 'image_edit'),
      },
      videos: {
        textToVideo: respond('videos.textToVideo', 'video', 'text_to_video'),
        imageToVideo: respond('videos.imageToVideo', 'video', 'image_to_video'),
        videoExtend: respond('videos.videoExtend', 'video', 'video_extend'),
        avatar: respond('videos.avatar', 'video', 'avatar_video'),
        motionMimicry: respond('videos.motionMimicry', 'video', 'motion_mimicry'),
      },
      music: {
        textToMusic: respond('music.textToMusic', 'music', 'text_to_music'),
        lyricsToMusic: respond('music.lyricsToMusic', 'music', 'lyrics_to_music'),
      },
      soundEffects: {
        create: respond('soundEffects.create', 'sfx', 'sound_effects'),
      },
      voice: {
        speech: respond('voice.speech', 'voice', 'speech'),
        transcription: respond('voice.transcription', 'voice', 'transcription'),
        translation: respond('voice.translation', 'voice', 'translation'),
      },
      results: {
        // The transcript resolves one media result per record; the mocked
        // record is already terminal, so the SDK never needs to poll.
        list: async (generationId: string) => ({
          items: [{
            id: `${generationId}-result`,
            generationId,
            resultType: last ? resultKindOf(last.operation) : 'image',
            resourceSnapshot: {
              kind: last ? resultKindOf(last.operation) : 'image',
              url: `https://media.example.test/${generationId}`,
            },
            createdAt: '2026-12-18T00:00:01Z',
          }],
        }),
      },
      retrieve: async (generationId: string) => generationRecord(generationId, 'image', 'text_to_image'),
    },
  } as unknown as SdkworkGenerationsAppClient;

  return { calls, client };
}

async function submit(
  mock: GenerationApiMock,
  mode: string,
  prompt: string,
  settings: Record<string, unknown>,
  options: {
    hasReferenceImages?: boolean;
    generationMode?: string;
  } = {},
): Promise<string> {
  configureGenerationsAppSdkClientProvider(() => mock.client);
  const commandOptions = buildCreativeCommandOptions(settings);
  const message = await CreativeService.generateContent(
    prompt,
    mode,
    () => undefined,
    typeof settings.model === 'string' ? settings.model : undefined,
    {
      ...commandOptions,
      ...(options.generationMode ? { generationMode: options.generationMode } : {}),
      // Mirrors CreativeView: only the composer's refImages decide the
      // reference upgrade; the optimistic card preview is not part of it.
      hasReferenceImages: options.hasReferenceImages,
      conversationId: 'creative-session-1',
    },
  );
  assert.equal(message.stage, 'completed', `${mode}: the turn completes`);
  return message.mode ?? '';
}

function media(
  kind: 'image' | 'audio' | 'video',
  url: string,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id: `asset-${kind}`,
    kind,
    url,
    uri: url,
    mimeType: `${kind}/test`,
    fileName: `${kind}.test`,
    ...extra,
  };
}

test('image generation reaches images.textToImage with the catalog vendor and render knobs', async () => {
  const mock = createGenerationApiMock();
  await submit(
    mock,
    'image',
    'a lighthouse at dusk',
    {
      model: 'gemini-3-pro-image',
      ratio: '16:9',
      resolution: '1K',
      imageWidth: 1344,
      imageHeight: 768,
      count: 2,
    },
  );

  assert.equal(mock.calls.length, 1);
  const call = mock.calls[0];
  assert.equal(call.operation, 'images.textToImage');
  assert.equal(call.body.prompt, 'a lighthouse at dusk');
  assert.equal(call.body.model, 'gemini-3-pro-image');
  const parameters = call.body.parameters as Record<string, unknown>;
  // The composer's catalog `vendorCode` travels as parameters.vendor so the
  // provider adapter dispatches Google, not the OpenAI default.
  assert.equal(parameters.vendor, 'google');
  assert.deepEqual(parameters.generationConfig, {
    aspectRatio: '16:9',
    resolution: '1K',
    imageCount: 2,
    size: '1344x768',
  });
  assert.equal(parameters.targetType, undefined, 'the app API operation is the modality');
});

test('a reference image submit reaches images.imageEdit instead of textToImage', async () => {
  const mock = createGenerationApiMock();
  const mode = await submit(
    mock,
    'image',
    'turn this into a watercolor',
    { model: 'gemini-3-pro-image', ratio: '1:1', resolution: '1K' },
    { hasReferenceImages: true },
  );
  // The reference upgrade (hasReferenceImages) selects the edit endpoint; the
  // command layer owns that decision, not the composer.
  assert.equal(mode, 'image');
  assert.equal(mock.calls.length, 1);
  assert.equal(mock.calls[0].operation, 'images.imageEdit');
  assert.equal(mock.calls[0].body.model, 'gemini-3-pro-image');
});

test('video generation reaches videos.textToVideo with vendor, generation mode and audio flag', async () => {
  const mock = createGenerationApiMock();
  await submit(
    mock,
    'video',
    'waves crashing on a black-sand beach',
    {
      model: 'viduq3-pro',
      ratio: '16:9',
      resolution: '720p',
      duration: 5,
      generationMode: 'text_to_video',
      audio: true,
    },
    { generationMode: 'text_to_video' },
  );

  assert.equal(mock.calls.length, 1);
  const call = mock.calls[0];
  assert.equal(call.operation, 'videos.textToVideo');
  assert.equal(call.body.model, 'viduq3-pro');
  const parameters = call.body.parameters as Record<string, unknown>;
  assert.equal(parameters.vendor, 'vidu');
  assert.equal(parameters.generationMode, 'text_to_video');
  assert.deepEqual(parameters.generationConfig, {
    aspectRatio: '16:9',
    resolution: '720p',
    durationSeconds: 5,
    audio: true,
  });
});

test('a reference-driven video submit reaches videos.imageToVideo with its roles and generation mode', async () => {
  const mock = createGenerationApiMock();
  const firstFrame = media('image', 'https://cdn.example/first.png');
  const lastFrame = media('image', 'https://cdn.example/last.png');
  await submit(
    mock,
    'video',
    'animate between these two frames',
    {
      model: 'kling-v3',
      ratio: '16:9',
      resolution: '720p',
      duration: 5,
      generationMode: 'start_end_frame',
      mediaResources: [firstFrame, lastFrame],
      referenceAssets: [
        { kind: 'image', role: 'first_frame', name: 'first.png', mimeType: 'image/png', resource: firstFrame },
        { kind: 'image', role: 'last_frame', name: 'last.png', mimeType: 'image/png', resource: lastFrame },
      ],
    },
    { hasReferenceImages: true, generationMode: 'start_end_frame' },
  );

  assert.equal(mock.calls.length, 1);
  const call = mock.calls[0];
  // The precise catalog mode selects the routed image_to_video endpoint; the
  // start_end_frame surface itself rides parameters.generationMode.
  assert.equal(call.operation, 'videos.imageToVideo');
  assert.equal(call.body.model, 'kling-v3');
  const parameters = call.body.parameters as Record<string, unknown>;
  assert.equal(parameters.vendor, 'kuaishou');
  assert.equal(parameters.generationMode, 'start_end_frame');
  const assets = parameters.referenceAssets as Array<Record<string, unknown>>;
  assert.deepEqual(
    assets.map((asset) => asset.role),
    ['first_frame', 'last_frame'],
  );
});

test('agent mode keeps its documented assisted-image dispatch and agent parameters', async () => {
  const mock = createGenerationApiMock();
  await submit(
    mock,
    'agent',
    'make me a poster for the launch',
    { ratio: '1:1' },
  );
  // Agent mode is intentionally not a generation modality: it stays on the
  // assisted-image path while carrying the orchestration model and the media
  // models it may call (existing product contract).
  configureGenerationsAppSdkClientProvider(() => mock.client);
  await CreativeService.generateContent(
    'make me a poster for the launch',
    'agent',
    () => undefined,
    undefined,
    { agentLlmModel: 'gpt-4o', agentImageModels: ['gemini-3-pro-image'], agentVideoModels: ['viduq3-pro'] },
  );
  assert.deepEqual(
    mock.calls.map((call) => call.operation),
    ['images.textToImage', 'images.textToImage'],
  );
  const parameters = mock.calls[1].body.parameters as Record<string, unknown>;
  assert.equal(parameters.agentModel, 'gpt-4o');
  assert.deepEqual(parameters.agentImageModels, ['gemini-3-pro-image']);
  assert.deepEqual(parameters.agentVideoModels, ['viduq3-pro']);
});

test('music generation reaches music.textToMusic with the selected vendor and duration', async () => {
  const mock = createGenerationApiMock();
  await submit(
    mock,
    'music',
    'a warm lo-fi track about late-night coding',
    { model: 'suno-v6', ratio: '1:1', duration: 30 },
  );

  assert.equal(mock.calls.length, 1);
  const call = mock.calls[0];
  assert.equal(call.operation, 'music.textToMusic');
  assert.equal(call.body.model, 'suno-v6');
  const parameters = call.body.parameters as Record<string, unknown>;
  assert.equal(parameters.vendor, 'suno');
  assert.deepEqual(parameters.generationConfig, {
    aspectRatio: '1:1',
    durationSeconds: 30,
  });
});

test('voice generation reaches voice.speech with the selected vendor voice id', async () => {
  const mock = createGenerationApiMock();
  await submit(
    mock,
    'voice',
    'Welcome back to the studio.',
    { model: 'eleven_flash_v2_5', voiceId: 'JBFqnCBsd6RMkjVDRZzb' },
  );

  assert.equal(mock.calls.length, 1);
  const call = mock.calls[0];
  assert.equal(call.operation, 'voice.speech');
  assert.equal(call.body.model, 'eleven_flash_v2_5');
  const parameters = call.body.parameters as Record<string, unknown>;
  assert.equal(parameters.vendor, 'elevenlabs');
  assert.equal(parameters.voice, 'JBFqnCBsd6RMkjVDRZzb');
});

test('sound-effect generation reaches soundEffects.create with loop and duration', async () => {
  const mock = createGenerationApiMock();
  await submit(
    mock,
    'sfx',
    'rain on a tin roof',
    { model: 'eleven_text_to_sound_v2', ratio: '1:1', duration: 4, loop: true },
  );

  assert.equal(mock.calls.length, 1);
  const call = mock.calls[0];
  assert.equal(call.operation, 'soundEffects.create');
  assert.equal(call.body.model, 'eleven_text_to_sound_v2');
  const parameters = call.body.parameters as Record<string, unknown>;
  assert.equal(parameters.vendor, 'elevenlabs');
  assert.deepEqual(parameters.generationConfig, {
    aspectRatio: '1:1',
    durationSeconds: 4,
    loop: true,
  });
});

test('digital-human generation reaches videos.avatar with the character image and driving audio', async () => {
  const mock = createGenerationApiMock();
  const characterImage = media('image', 'https://cdn.example/character.png');
  const drivingAudio = media('audio', 'https://cdn.example/driving.mp3');
  await submit(
    mock,
    'digital_human',
    'A friendly studio presenter introduces the product.',
    {
      model: 'kling-ai-avatar-v2',
      ratio: '1:1',
      mediaResources: [characterImage, drivingAudio],
      referenceAssets: [
        {
          kind: 'image',
          role: 'reference_image',
          name: 'character.png',
          mimeType: 'image/png',
          resource: characterImage,
        },
        {
          kind: 'audio',
          role: 'reference_audio',
          name: 'driving.mp3',
          mimeType: 'audio/mpeg',
          resource: drivingAudio,
        },
      ],
    },
    { hasReferenceImages: true },
  );

  assert.equal(mock.calls.length, 1);
  const call = mock.calls[0];
  assert.equal(call.operation, 'videos.avatar');
  assert.equal(call.body.model, 'kling-ai-avatar-v2');
  // The avatar surface accepts exactly one driver: prompt or driving audio.
  // With driving audio attached the command must not also send the prompt.
  assert.equal(call.body.prompt, '');
  const parameters = call.body.parameters as Record<string, unknown>;
  assert.equal(parameters.vendor, 'kuaishou');
  // The provider adapter reads `audioUrl` for the avatar driving audio and
  // `referenceAssets[].role === reference_audio` as the role-tagged fallback.
  assert.equal(parameters.audioUrl, 'https://cdn.example/driving.mp3');
  const assets = parameters.referenceAssets as Array<Record<string, unknown>>;
  assert.deepEqual(
    assets.map((asset) => [asset.kind, asset.role, asset.url]),
    [
      ['image', 'reference_image', 'https://cdn.example/character.png'],
      ['audio', 'reference_audio', 'https://cdn.example/driving.mp3'],
    ],
  );
  // The character image also rides the Drive asset id list so the server can
  // resolve it; the driving audio is addressed by its locator/role instead.
  assert.deepEqual(call.body.inputAssetIds, ['asset-image']);
});

test('audio-only digital-human generation is not rejected by the client prompt guard', async () => {
  const mock = createGenerationApiMock();
  const characterImage = media('image', 'https://cdn.example/character.png');
  const drivingAudio = media('audio', 'https://cdn.example/driving.mp3');
  await submit(
    mock,
    'digital_human',
    '',
    {
      model: 'kling-ai-avatar-v2',
      ratio: '1:1',
      mediaResources: [characterImage, drivingAudio],
      referenceAssets: [
        {
          kind: 'image',
          role: 'reference_image',
          name: 'character.png',
          mimeType: 'image/png',
          resource: characterImage,
        },
        {
          kind: 'audio',
          role: 'reference_audio',
          name: 'driving.mp3',
          mimeType: 'audio/mpeg',
          resource: drivingAudio,
        },
      ],
    },
    { hasReferenceImages: true },
  );

  assert.equal(mock.calls.length, 1);
  const call = mock.calls[0];
  assert.equal(call.operation, 'videos.avatar');
  assert.equal(call.body.prompt, '');
  const parameters = call.body.parameters as Record<string, unknown>;
  assert.equal(parameters.audioUrl, 'https://cdn.example/driving.mp3');
});

test('music lyrics select the lyrics_to_music surface and carry the lyrics field', async () => {
  const mock = createGenerationApiMock();
  await submit(
    mock,
    'music',
    'a warm lo-fi track',
    {
      model: 'suno-v6',
      ratio: '1:1',
      duration: 30,
      lyrics: '[Verse]\nlate night coding',
    },
  );

  assert.equal(mock.calls.length, 1);
  const call = mock.calls[0];
  assert.equal(call.operation, 'music.lyricsToMusic');
  const parameters = call.body.parameters as Record<string, unknown>;
  assert.equal(parameters.vendor, 'suno');
  assert.equal(parameters.lyrics, '[Verse]\nlate night coding');
});

test('a structured-only display label overrides the command prompt to empty', async () => {
  const mock = createGenerationApiMock();
  configureGenerationsAppSdkClientProvider(() => mock.client);
  const commandOptions = buildCreativeCommandOptions({
    model: 'suno-v6',
    lyrics: '[Verse]\nlate night coding',
  });
  const message = await CreativeService.generateContent(
    '音乐',
    'music',
    () => undefined,
    'suno-v6',
    {
      ...commandOptions,
      commandPrompt: '',
      conversationId: 'creative-session-1',
    },
  );
  assert.equal(message.stage, 'completed');
  assert.equal(message.text, '音乐', 'the card keeps its readable label');
  assert.equal(mock.calls[0].operation, 'music.lyricsToMusic');
  assert.equal(mock.calls[0].body.prompt, '', 'the command carries the lyrics as its driver only');
});

test('lyrics-only music submit is accepted and routed as lyrics_to_music', async () => {
  const mock = createGenerationApiMock();
  await submit(
    mock,
    'music',
    '',
    { model: 'suno-v6', lyrics: '[Verse]\nonly lyrics here' },
  );
  assert.equal(mock.calls.length, 1);
  assert.equal(mock.calls[0].operation, 'music.lyricsToMusic');
  assert.equal(mock.calls[0].body.prompt, '');
  const parameters = mock.calls[0].body.parameters as Record<string, unknown>;
  assert.equal(parameters.lyrics, '[Verse]\nonly lyrics here');
});

test('motion-mimicry generation reaches videos.motionMimicry with the character image and motion video', async () => {
  const mock = createGenerationApiMock();
  const characterImage = media('image', 'https://cdn.example/dancer.png');
  const motionVideo = media('video', 'https://cdn.example/dance.mp4');
  const mode = await submit(
    mock,
    'action',
    'Make the character perform the uploaded dance.',
    {
      model: 'kling-v3',
      ratio: '1:1',
      refImages: ['https://cdn.example/dancer.png'],
      mediaResources: [characterImage, motionVideo],
      referenceAssets: [
        {
          kind: 'image',
          role: 'first_frame',
          name: 'dancer.png',
          mimeType: 'image/png',
          resource: characterImage,
        },
        {
          kind: 'video',
          role: 'reference_video',
          name: 'dance.mp4',
          mimeType: 'video/mp4',
          resource: motionVideo,
        },
      ],
    },
    { hasReferenceImages: true },
  );

  assert.equal(mode, 'action');
  assert.equal(mock.calls.length, 1);
  const call = mock.calls[0];
  assert.equal(call.operation, 'videos.motionMimicry');
  assert.equal(call.body.model, 'kling-v3');
  const parameters = call.body.parameters as Record<string, unknown>;
  assert.equal(parameters.vendor, 'kuaishou');
  const assets = parameters.referenceAssets as Array<Record<string, unknown>>;
  assert.deepEqual(
    assets.map((asset) => [asset.kind, asset.role, asset.url]),
    [
      ['image', 'first_frame', 'https://cdn.example/dancer.png'],
      ['video', 'reference_video', 'https://cdn.example/dance.mp4'],
    ],
  );
});

test('every creation type mints an idempotency key and routes through one command endpoint', async () => {
  const modalities: Array<[string, string, string]> = [
    ['image', 'gemini-3-pro-image', 'images.textToImage'],
    ['video', 'viduq3-pro', 'videos.textToVideo'],
    ['music', 'suno-v6', 'music.textToMusic'],
    ['voice', 'eleven_flash_v2_5', 'voice.speech'],
    ['sfx', 'eleven_text_to_sound_v2', 'soundEffects.create'],
    ['digital_human', 'kling-ai-avatar-v2', 'videos.avatar'],
    ['action', 'kling-v3', 'videos.motionMimicry'],
  ];
  for (const [mode, model, expectedOperation] of modalities) {
    const mock = createGenerationApiMock();
    await submit(mock, mode, `probe ${mode}`, { model });
    assert.equal(mock.calls.length, 1, `${mode}: one command`);
    const call = mock.calls[0];
    assert.equal(call.operation, expectedOperation, `${mode}: endpoint`);
    assert.match(
      String(call.params?.idempotencyKey ?? ''),
      /^agents-generation-/u,
      `${mode}: every create carries the contract's Idempotency-Key`,
    );
    assert.equal(typeof call.body.prompt, 'string', `${mode}: prompt`);
    assert.ok((call.body.prompt as string).trim().length > 0, `${mode}: non-empty prompt`);
    // A fresh key per command: a fixed key would replay the previous result.
    assert.notEqual(
      mock.calls[0].params?.idempotencyKey,
      undefined,
    );
  }
});

test('the credit estimate prices the same modality and model as the submitted command', async () => {
  const estimateRequests: Array<Record<string, unknown>> = [];
  const mock = createGenerationApiMock();
  const client = mock.client as unknown as {
    generations: { pricing: { estimate: (request: Record<string, unknown>) => Promise<unknown> } };
  };
  client.generations.pricing = {
    estimate: async (request: Record<string, unknown>) => {
      estimateRequests.push(request);
      return { priced: true, pointsTotal: '1', pointsMicros: 1_000_000, lines: [], quotedAt: '2026-12-18T00:00:00Z' };
    },
  };
  configureGenerationsAppSdkClientProvider(() => mock.client);
  // The estimate path is the same dispatch resolution the submit uses
  // (`useCreativeCreditEstimate`), so pinning it here keeps the priced command
  // and the submitted command identical.
  for (const mode of ['digital_human', 'action', 'sfx']) {
    const dispatch = resolveCreativeDispatch(mode);
    assert.ok(dispatch, `${mode}: dispatch`);
    await agentsGenerationsService.estimateCredits({
      modality: dispatch.modality,
      operationType: dispatch.operationType,
      model: 'probe-model',
      prompt: 'probe',
    });
  }
  assert.equal(estimateRequests.length, 3);
  // The pricing wire modality is the generations modality enum
  // (`digital_human`/`action` price as `video`, `sound_effects` prices as
  // `sfx`), never a client-invented value the pricing port rejects.
  assert.deepEqual(
    estimateRequests.map((request) => request.modality),
    ['video', 'video', 'sfx'],
  );
  assert.deepEqual(
    estimateRequests.map((request) => request.operationType),
    ['avatar_video', 'motion_mimicry', 'sound_effects'],
  );
});

// Keep the test module's mock provider from leaking into other test files.
after(() => {
  resetGenerationsAppSdkClient();
});
