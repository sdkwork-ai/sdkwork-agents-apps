/**
 * Project the sibling `sdkwork-models` catalog into this app's static creative
 * model catalog (`packages/sdkwork-agents-pc-commons/.../staticCreativeModelCatalog.ts`).
 *
 * The creative surface picks a model per creation type and submits its
 * sdkwork-models `modelId` plus `vendorCode` to the generations command plane.
 * That only works when every listed entry is a real catalog model owned by a
 * vendor the generations provider adapter can dispatch, so the list is derived
 * from the catalog instead of hand-kept.
 *
 * Each entry also carries the parameter support the picker must respect:
 * - video: catalog `model-video-profiles` (generation modes, ratios, resolution
 *   tiers, duration policy, audio) intersected with the modes the generations
 *   provider adapter can actually dispatch for that vendor;
 * - image / music / voice / sound effects: the vendor surface policy below,
 *   which mirrors the adapter's request mapping (`sdkwork-generations`
 *   `crates/...-provider-adapter`).
 *
 * Regenerate after a catalog bump:
 *
 *   node scripts/generate-creative-model-catalog.mjs
 *
 * Verify the committed file is in sync without writing:
 *
 *   node scripts/generate-creative-model-catalog.mjs --check
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const modelsRoot = process.env.SDKWORK_MODELS_ROOT
  ?? resolve(appRoot, '..', '..', '..', 'sdkwork-models', 'models')
const target = join(
  appRoot,
  'packages',
  'sdkwork-agents-pc-commons',
  'src',
  'creative-model-catalog',
  'staticCreativeModelCatalog.ts',
)
const checkOnly = process.argv.includes('--check')

/**
 * One creation type's catalog selection rule.
 *
 * `capability` is the catalog capability a listed row must declare;
 * `queryCapabilities` is the same value as the app API `capabilities` filter
 * (empty when the capability code would also match a sibling type, so the
 * client filters that type itself); `outputModalities` are the modalities the
 * model must produce; `vendorCodes` are the catalog vendor codes the
 * generations provider adapter can dispatch.
 */
const PROFILES = {
  image: {
    capability: 'image',
    queryCapabilities: ['image'],
    outputModalities: ['image'],
    vendorCodes: ['openai', 'google', 'kuaishou', 'vidu', 'bytedance'],
    excludedModelIdTokens: [],
  },
  video: {
    capability: 'video',
    queryCapabilities: ['video'],
    outputModalities: ['video'],
    vendorCodes: ['openai', 'google', 'kuaishou', 'vidu', 'bytedance'],
    excludedModelIdTokens: [],
  },
  music: {
    capability: 'music',
    queryCapabilities: ['music'],
    outputModalities: ['music'],
    vendorCodes: ['suno', 'minimax', 'elevenlabs', 'mureka', 'stability_ai'],
    excludedModelIdTokens: [],
  },
  voice: {
    capability: 'audio',
    queryCapabilities: ['audio'],
    outputModalities: ['audio'],
    vendorCodes: ['elevenlabs', 'bytedance'],
    // Realtime voice agents declare the `audio` capability but the generation
    // plane only wires text-to-speech surfaces.
    excludedModelIdTokens: ['realtime'],
  },
  sound_effects: {
    capability: 'sfx',
    // `sfx` shares the `music` capability code on the wire, so the query stays
    // unfiltered and the client keeps only the sound-effect models.
    queryCapabilities: [],
    outputModalities: ['audio'],
    // ElevenLabs, Kling and Vidu have wired sound-effect surfaces; the Kling
    // video-to-audio and Vidu timing-conditioned variants need inputs the
    // composer does not carry, so they are excluded.
    vendorCodes: ['elevenlabs', 'kuaishou', 'vidu'],
    excludedModelIdTokens: ['v2a', 'timing2audio'],
  },
  digital_human: null,
  action: null,
}

/**
 * Static-only creation types are selected from the catalog's video profiles:
 * a model whose profile declares `avatar` or `motion_control` is a real vendor
 * model id the adapter can submit, unlike picker-only mode labels.
 */
const STATIC_ONLY_PROFILES = {
  digital_human: {
    profileMode: 'avatar',
    vendorCodes: ['kuaishou'],
    preferredOrder: ['kling-ai-avatar-v2', 'kling-v3'],
    copy: {
      'kling-ai-avatar-v2': {
        label: 'Kling Avatar v2',
        desc: 'Kling Avatar v2 turns a character image and driving audio into a lip-synced digital-human video.',
        spark: true,
      },
      'kling-v3': {
        label: 'Kling v3',
        desc: 'Kling Video 3.0 also exposes the digital-human avatar surface at up to 1080p.',
      },
    },
  },
  action: {
    profileMode: 'motion_control',
    vendorCodes: ['kuaishou'],
    preferredOrder: ['kling-v3'],
    copy: {
      'kling-v3': {
        label: 'Kling v3',
        desc: 'Kling Video 3.0 motion control: a performance reference video drives the character image at up to 1080p.',
        spark: true,
        isNew: true,
      },
    },
  },
}

/**
 * Video generation modes the generations provider adapter dispatches per
 * vendor surface for the composer's video creation type. Avatar and
 * motion-mimicry models belong to the digital-human / action creation types,
 * not to the video picker.
 */
const ADAPTER_VIDEO_MODES = {
  openai: ['text_to_video', 'image_to_video'],
  google: ['text_to_video'],
  kuaishou: ['text_to_video', 'image_to_video', 'start_end_frame'],
  vidu: ['text_to_video', 'image_to_video', 'reference_to_video', 'start_end_frame'],
  bytedance: ['text_to_video', 'image_to_video', 'reference_to_video', 'start_end_frame'],
}

/** Canonical display order for video generation modes. */
const VIDEO_MODE_ORDER = [
  'text_to_video',
  'image_to_video',
  'reference_to_video',
  'start_end_frame',
  'multi_shot',
  'avatar',
  'motion_control',
]

/** Canonical aspect-ratio order (wide to tall). */
const ASPECT_RATIO_ORDER = ['21:9', '16:9', '3:2', '4:3', '1:1', '3:4', '2:3', '9:16']

/** Resolution tier order used to sort the picker rows. */
const RESOLUTION_RANK = {
  '480p': 1,
  '540p': 2,
  '720p': 3,
  '768p': 4,
  '1080p': 5,
  '2k': 6,
  '4k': 7,
}

/**
 * Image parameter policy per vendor surface.
 *
 * `resolutions` lists the tiers the adapter transmits (or that the vendor's
 * fixed output matches); `customSize` marks vendors whose surface accepts an
 * explicit `WIDTHxHEIGHT`; `maxCount` is the per-command image limit;
 * `maxReferenceImages` bounds the reference uploads the wired surface accepts.
 */
const IMAGE_POLICIES = {
  openai: {
    aspectRatios: ['1:1', '3:2', '2:3', '16:9', '9:16'],
    resolutions: ['1K', '2K', '4K'],
    customSize: true,
    maxCount: 4,
    maxReferenceImages: 4,
  },
  bytedance: {
    aspectRatios: ['1:1', '4:3', '3:4', '16:9', '9:16', '21:9'],
    resolutions: ['1K', '2K', '4K'],
    customSize: true,
    maxCount: 4,
    maxReferenceImages: 4,
  },
  kuaishou: {
    // Kling images take an aspect ratio only; the surface exposes no size tier.
    aspectRatios: ['1:1', '4:3', '3:4', '16:9', '9:16', '21:9'],
    resolutions: ['1K'],
    customSize: false,
    maxCount: 1,
    maxReferenceImages: 1,
  },
  vidu: {
    aspectRatios: ['1:1', '4:3', '3:4', '16:9', '9:16'],
    resolutions: ['1K', '2K', '4K'],
    customSize: false,
    maxCount: 1,
    maxReferenceImages: 7,
  },
  google: {
    // The wired Gemini image surface
    // (`/google/v1beta/models/{model}:generateImages`) accepts base64-encoded
    // reference bytes only, while the command plane carries image URLs; the
    // adapter rejects a reference-conditioned Gemini image command instead of
    // silently dropping the references. The picker therefore advertises the
    // text-only surface, not a reference-edit one.
    aspectRatios: ['1:1', '4:3', '3:4', '16:9', '9:16', '21:9'],
    resolutions: ['1K'],
    customSize: false,
    maxCount: 4,
    maxReferenceImages: 0,
  },
}

/**
 * Per-model reference constraints the vendor policy alone does not express.
 * `viduq1` is reference-only: the vendor rejects a text-only submit.
 */
const IMAGE_REFERENCE_OVERRIDES = {
  'vidu/viduq1': { minReferenceImages: 1 },
}

/** Music parameter policy per vendor surface. */
const MUSIC_POLICIES = {
  suno: {
    duration: { minSeconds: 5, maxSeconds: 300, stepSeconds: 5, values: [], defaultSeconds: 120 },
    smartDuration: true,
    // Suno composes `lyrics_to_music` prompts from the lyrics field and
    // rejects the instrumental / lyrics-optimizer flags.
    supportsLyrics: true,
    supportsInstrumental: false,
  },
  minimax: {
    duration: null,
    smartDuration: false,
    supportsLyrics: true,
    supportsInstrumental: true,
  },
  elevenlabs: {
    duration: null,
    smartDuration: false,
    supportsLyrics: true,
    supportsInstrumental: true,
  },
  mureka: {
    duration: null,
    smartDuration: false,
    supportsLyrics: true,
    supportsInstrumental: false,
  },
  stability_ai: {
    duration: null,
    smartDuration: false,
    supportsLyrics: false,
    supportsInstrumental: false,
  },
}

/**
 * Speech voice options per vendor surface. Display names resolve through the
 * catalog i18n registry (`agents.creative.model.voice.<id>.label`), so the
 * generated file carries stable ids only.
 */
const VOICE_POLICIES = {
  elevenlabs: {
    constant: 'ELEVENLABS_VOICES',
    ids: [
      '21m00Tcm4TlvDq8ikWAM',
      'EXAVITQu4vr4xnSDxMaL',
      'AZnzlk1XvdvUeBnXmlld',
      'pNInz6obpgDQGcFmaJgB',
    ],
  },
  bytedance: {
    constant: 'BYTEDANCE_VOICES',
    ids: [
      'zh_female_cancan_mars',
    ],
  },
}

/** Sound-effect parameter policy per vendor surface. */
const SFX_POLICIES = {
  // ElevenLabs sound generation.
  elevenlabs: {
    duration: { minSeconds: 0.5, maxSeconds: 22, stepSeconds: 0.5, values: [], defaultSeconds: 4 },
    supportsLoop: true,
  },
  kuaishou: {
    duration: { minSeconds: 3, maxSeconds: 10, stepSeconds: 1, values: [], defaultSeconds: 5 },
    supportsLoop: false,
  },
  vidu: {
    duration: { minSeconds: 2, maxSeconds: 10, stepSeconds: 1, values: [], defaultSeconds: 4 },
    supportsLoop: false,
  },
}

/**
 * Conservative video modes for a catalog model the static baseline does not
 * carry yet: only the two modes every wired video vendor surface supports, so
 * the remote sync can list a newly published model without offering a surface
 * its vendor cannot dispatch.
 */
const VENDOR_VIDEO_FALLBACK_MODES = {
  openai: ['text_to_video', 'image_to_video'],
  google: ['text_to_video'],
  kuaishou: ['text_to_video', 'image_to_video'],
  vidu: ['text_to_video', 'image_to_video'],
  bytedance: ['text_to_video', 'image_to_video'],
}

const MODALITY_ORDER = ['image', 'video', 'music', 'voice', 'sound_effects', 'digital_human', 'action']

const STATIC_SYMBOL = {
  image: 'STATIC_IMAGE_MODELS',
  video: 'STATIC_VIDEO_MODELS',
  music: 'STATIC_MUSIC_MODELS',
  voice: 'STATIC_VOICE_MODELS',
  sound_effects: 'STATIC_SOUND_EFFECT_MODELS',
  digital_human: 'STATIC_DIGITAL_HUMAN_MODELS',
  action: 'STATIC_ACTION_MODELS',
}

/** Lifecycle stages a creation picker may offer. */
const SELECTABLE_LIFECYCLE = new Set(['active', 'preview'])

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

/** Every catalog model row across every `<vendor>/<region>/models` directory. */
function catalogModels() {
  const rows = []
  for (const vendor of readdirSync(modelsRoot, { withFileTypes: true })) {
    if (!vendor.isDirectory()) continue
    const vendorRoot = join(modelsRoot, vendor.name)
    for (const region of readdirSync(vendorRoot, { withFileTypes: true })) {
      if (!region.isDirectory()) continue
      const modelsDir = join(vendorRoot, region.name, 'models')
      if (!existsSync(modelsDir)) continue
      for (const file of readdirSync(modelsDir)) {
        if (!file.endsWith('.json')) continue
        rows.push(readJson(join(modelsDir, file)))
      }
    }
  }
  return rows
}

/** `vendor/modelId` -> catalog video profiles for that model. */
function catalogVideoProfiles() {
  const index = new Map()
  for (const vendor of readdirSync(modelsRoot, { withFileTypes: true })) {
    if (!vendor.isDirectory()) continue
    const vendorRoot = join(modelsRoot, vendor.name)
    for (const region of readdirSync(vendorRoot, { withFileTypes: true })) {
      if (!region.isDirectory()) continue
      const profilesDir = join(vendorRoot, region.name, 'model-video-profiles')
      if (!existsSync(profilesDir)) continue
      for (const file of readdirSync(profilesDir)) {
        if (!file.endsWith('.json')) continue
        const row = readJson(join(profilesDir, file))
        index.set(`${row.vendorCode}/${row.modelId}`, row.profiles ?? [])
      }
    }
  }
  return index
}

/** Stable unique list preserving the canonical order of known values. */
function orderedUnique(values, order) {
  const unique = [...new Set(values.filter((value) => typeof value === 'string' && value.trim() !== ''))]
  return unique.sort((left, right) => {
    const leftIndex = order.indexOf(left)
    const rightIndex = order.indexOf(right)
    if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right)
    if (leftIndex === -1) return 1
    if (rightIndex === -1) return -1
    return leftIndex - rightIndex
  })
}

function sortedResolutions(values) {
  const unique = [...new Set(values.map((value) => String(value).toLowerCase()).filter(Boolean))]
  return unique.sort((left, right) => (RESOLUTION_RANK[left] ?? 99) - (RESOLUTION_RANK[right] ?? 99))
}

/**
 * Per-model video parameter profile: the catalog's modes narrowed to what the
 * adapter dispatches, plus the union of the accepted ratios, resolutions and
 * duration/policy across the model's catalog profiles.
 */
function videoParameters(vendorCode, profiles) {
  if (!profiles || profiles.length === 0) return undefined
  const supported = ADAPTER_VIDEO_MODES[vendorCode] ?? []
  const generationModes = orderedUnique(
    profiles.map((profile) => profile.generationMode).filter((mode) => supported.includes(mode)),
    VIDEO_MODE_ORDER,
  )
  if (generationModes.length === 0) return undefined

  // Only profiles the picker can actually dispatch describe its knobs: an
  // avatar/motion-control profile declares its own stream duration (2-300s) and
  // must not widen the video generation control.
  const dispatchable = profiles.filter((profile) => generationModes.includes(profile.generationMode))
  const aspectRatios = orderedUnique(
    dispatchable.flatMap((profile) => profile.aspectRatios ?? []),
    ASPECT_RATIO_ORDER,
  )
  const resolutions = sortedResolutions(
    dispatchable.map((profile) => profile.resolution).filter(Boolean),
  )

  const options = [...new Set(
    dispatchable.flatMap((profile) => profile.durationOptions ?? []).filter((value) => Number.isFinite(value)),
  )].sort((left, right) => left - right)
  const ranges = dispatchable.filter((profile) => (
    profile.durationPolicy === 'range'
    && Number.isFinite(profile.minDurationSeconds)
    && Number.isFinite(profile.maxDurationSeconds)
  ))
  const fixed = dispatchable
    .map((profile) => profile.durationSeconds)
    .filter((value) => Number.isFinite(value))
  let duration
  if (options.length > 0) {
    // Discrete duration controls (Sora 4/8/12, Veo 4/6/8) must offer exactly the
    // vendor-accepted values, never a continuous slider across them.
    duration = {
      minSeconds: options[0],
      maxSeconds: options[options.length - 1],
      stepSeconds: options.length > 1 ? options[1] - options[0] : 1,
      values: options,
      defaultSeconds: options[0],
    }
  } else if (ranges.length > 0) {
    const minSeconds = Math.min(...ranges.map((profile) => profile.minDurationSeconds))
    const maxSeconds = Math.max(...ranges.map((profile) => profile.maxDurationSeconds))
    const stepSeconds = Math.max(1, Math.min(...ranges.map((profile) => profile.durationStepSeconds ?? 1)))
    const defaultProfile = profiles.find((profile) => profile.isDefault === true) ?? ranges[0]
    const defaultSeconds = Math.min(
      maxSeconds,
      Math.max(minSeconds, Number(defaultProfile.minDurationSeconds ?? minSeconds)),
    )
    duration = { minSeconds, maxSeconds, stepSeconds, values: [], defaultSeconds }
  } else if (fixed.length > 0) {
    const values = [...new Set(fixed)].sort((left, right) => left - right)
    duration = {
      minSeconds: values[0],
      maxSeconds: values[values.length - 1],
      stepSeconds: values.length > 1 ? values[1] - values[0] : 1,
      values,
      defaultSeconds: values[0],
    }
  } else {
    duration = null
  }

  return {
    generationModes,
    aspectRatios,
    resolutions,
    duration,
    outputAudio: dispatchable.some((profile) => profile.outputAudio === true),
  }
}

/** Per-model image parameter block (the upload limit stays vendor-level). */
function imageModelParameters(vendorCode, modelId) {
  const policy = IMAGE_POLICIES[vendorCode]
  if (policy === undefined) return undefined
  const modelPolicy = { ...policy }
  delete modelPolicy.maxReferenceImages
  const override = IMAGE_REFERENCE_OVERRIDES[`${vendorCode}/${modelId}`]
  return override === undefined ? modelPolicy : { ...modelPolicy, ...override }
}

/** Per-model parameter facets emitted into the static catalog entry. */
function parametersFor(modality, model, videoProfiles) {
  if (modality === 'video') {
    const video = videoParameters(model.vendorCode, videoProfiles.get(`${model.vendorCode}/${model.modelId}`))
    return video === undefined ? undefined : { video }
  }
  if (modality === 'image') {
    const image = imageModelParameters(model.vendorCode, model.modelId)
    return image === undefined ? undefined : { image }
  }
  if (modality === 'music') {
    const music = MUSIC_POLICIES[model.vendorCode]
    return music === undefined ? undefined : { music }
  }
  if (modality === 'voice') {
    const voice = VOICE_POLICIES[model.vendorCode]
    return voice === undefined ? undefined : { voice: `VOICE_CONSTANT:${voice.constant}` }
  }
  if (modality === 'sound_effects') {
    const sound = SFX_POLICIES[model.vendorCode]
    return sound === undefined ? undefined : { sound_effects: sound }
  }
  return undefined
}

/**
 * Catalog models the generation backend can dispatch for one creation type.
 *
 * `listed` mirrors the app catalog's own public filter (listed + routable), so
 * the static baseline and the remote sync see the same model population.
 */
function modelsFor(modality, rows) {
  const profile = PROFILES[modality]
  const matched = rows.filter((model) => (
    model.primaryCapability === profile.capability
    && profile.vendorCodes.includes(model.vendorCode)
    && SELECTABLE_LIFECYCLE.has(model.lifecycle)
    && model.shelfState === 'listed'
    && model.routingState === 'enabled'
    && !profile.excludedModelIdTokens.some((token) => model.modelId.toLowerCase().includes(token))
    && (model.outputModalities ?? []).some((value) => profile.outputModalities.includes(value))
  ))
  return dedupe(matched)
}

/**
 * The music surfaces (Suno, MiniMax, ElevenLabs, Mureka, Stability AI) are
 * catalog-only: the models catalog records them without routing because it
 * publishes no per-generation API price, while the generations adapter
 * dispatches them through the Cloud Router vendor endpoints. Keep the newest
 * non-retired row per model id.
 */
function catalogOnlyMusicModels(rows) {
  const profile = PROFILES.music
  const matched = rows.filter((model) => (
    model.primaryCapability === profile.capability
    && profile.vendorCodes.includes(model.vendorCode)
    && model.lifecycle !== 'retired'
    && model.lifecycle !== 'deprecated'
    && (model.outputModalities ?? []).some((value) => profile.outputModalities.includes(value))
  ))
  return dedupe(matched)
}

/**
 * TTS-capable models are the ones the catalog publishes a voice list for
 * (`<vendor>/<region>/model-voices/<modelId>.json`): speech models that only
 * expose a raw synthesis endpoint carry no voice file.
 */
function voiceModels(rows) {
  const withVoiceLists = rows.filter((model) => (
    existsSync(join(modelsRoot, model.vendorCode, model.regionCode, 'model-voices', `${model.modelId}.json`))
  ))
  return modelsFor('voice', withVoiceLists)
}

/** Models whose video profiles declare one static-only creation mode. */
function staticOnlyModels(modality, rows, videoProfiles) {
  const profile = STATIC_ONLY_PROFILES[modality]
  const matched = rows.filter((model) => {
    if (!profile.vendorCodes.includes(model.vendorCode)) return false
    if (!SELECTABLE_LIFECYCLE.has(model.lifecycle)) return false
    if (model.shelfState !== 'listed' || model.routingState !== 'enabled') return false
    const profiles = videoProfiles.get(`${model.vendorCode}/${model.modelId}`) ?? []
    return profiles.some((entry) => entry.generationMode === profile.profileMode)
  })
  const deduped = dedupe(matched)
  const preferred = new Map(profile.preferredOrder.map((id, index) => [id, index]))
  return deduped.sort((left, right) => {
    const leftIndex = preferred.get(left.modelId) ?? Number.MAX_SAFE_INTEGER
    const rightIndex = preferred.get(right.modelId) ?? Number.MAX_SAFE_INTEGER
    if (leftIndex !== rightIndex) return leftIndex - rightIndex
    return Number(right.rankScore ?? 0) - Number(left.rankScore ?? 0)
  })
}

/** One row per `<vendor>/<modelId>`, preferring the `cn` region then the rank. */
function dedupe(rows) {
  const byKey = new Map()
  for (const row of rows) {
    const key = `${row.vendorCode}/${row.modelId}`
    const existing = byKey.get(key)
    if (existing === undefined) {
      byKey.set(key, row)
      continue
    }
    const existingCn = existing.regionCode === 'cn'
    const candidateCn = row.regionCode === 'cn'
    if ((candidateCn && !existingCn)
      || (candidateCn === existingCn && Number(row.rankScore ?? 0) > Number(existing.rankScore ?? 0))) {
      byKey.set(key, row)
    }
  }
  return [...byKey.values()].sort((left, right) => (
    Number(right.rankScore ?? 0) - Number(left.rankScore ?? 0)
    || left.displayName.localeCompare(right.displayName)
  ))
}

/** Single-quoted TypeScript literal, escaped through JSON. */
function js(value) {
  const json = JSON.stringify(value)
  return `'${json.slice(1, -1).replaceAll('\'', '\\\'')}'`
}

/** Collapse a catalog description into one display line. */
function descriptionOf(model) {
  const text = (model.description ?? '').replace(/\s+/gu, ' ').trim()
  if (text.length <= 160) return text
  return `${text.slice(0, 157)}...`
}

/** Render a JSON-compatible value as single-quoted TypeScript. */
function jsValue(value, indent = '      ') {
  if (value === null || value === undefined) return 'null'
  if (typeof value === 'string') return js(value)
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]'
    const scalar = value.every((entry) => typeof entry !== 'object' || entry === null)
    if (scalar) return `[${value.map((entry) => jsValue(entry, indent)).join(', ')}]`
    return `[\n${value.map((entry) => `${indent}  ${jsValue(entry, indent + '  ')}`).join(',\n')}\n${indent}]`
  }
  const entries = Object.entries(value)
  if (entries.length === 0) return '{}'
  return `{\n${entries
    .map(([key, entry]) => `${indent}  ${key}: ${jsValue(entry, indent + '  ')}`)
    .join(',\n')}\n${indent}}`
}

/** Render the `parameters` block, special-casing shared voice constants. */
function renderParameters(modality, parameters) {
  if (parameters === undefined) return []
  if (modality === 'voice' && typeof parameters.voice === 'string' && parameters.voice.startsWith('VOICE_CONSTANT:')) {
    const constant = parameters.voice.slice('VOICE_CONSTANT:'.length)
    return [
      '      parameters: {',
      '        voice: {',
      `          voices: ${constant}`,
      '        }',
      '      },',
    ]
  }
  return [`      parameters: ${jsValue(parameters)},`]
}

function renderCatalogModel(modality, model, order, videoProfiles) {
  const copy = STATIC_ONLY_PROFILES[modality]?.copy?.[model.modelId]
  const label = copy?.label ?? model.displayName
  const desc = copy?.desc ?? descriptionOf(model)
  const flags = [
    model.releaseStage === 'preview' ? "lifecycle: 'preview'" : undefined,
    model.releaseStage === 'preview' ? 'isNew: true' : undefined,
    copy?.spark === true ? 'spark: true' : undefined,
    copy?.isNew === true ? 'isNew: true' : undefined,
  ].filter((line, index, lines) => line !== undefined && lines.indexOf(line) === index)
  const parameters = parametersFor(modality, model, videoProfiles)
  return [
    '  staticModel(',
    `    ${js(modality)},`,
    `    ${order},`,
    '    {',
    `      id: ${js(model.modelId)},`,
    `      label: ${js(label)},`,
    ...(desc.length > 0 ? [`      desc: ${js(desc)},`] : []),
    `      vendorCode: ${js(model.vendorCode)},`,
    ...flags.map((line) => `      ${line},`),
    ...renderParameters(modality, parameters),
    '    },',
    '  ),',
  ].join('\n')
}

function renderProfiles() {
  return MODALITY_ORDER.map((modality) => {
    const profile = PROFILES[modality]
    if (profile === undefined || profile === null) return `  ${modality}: null,`
    const comment = modality === 'music'
      ? [
          '    // Every music surface the generations provider adapter dispatches:',
          '    // Suno, MiniMax, ElevenLabs, Mureka and Stability AI.',
        ]
      : modality === 'sound_effects'
        ? [
            '    // ElevenLabs, Kling and Vidu have wired sound-effect surfaces; the Kling',
            '    // video-to-audio and Vidu timing-conditioned variants need inputs the',
            '    // composer does not carry, so they are excluded.',
          ]
        : []
    return [
      `  ${modality}: {`,
      `    capability: ${js(profile.capability)},`,
      `    queryCapabilities: [${profile.queryCapabilities.map(js).join(', ')}],`,
      `    outputModalities: [${profile.outputModalities.map(js).join(', ')}],`,
      ...comment,
      `    vendorCodes: [${profile.vendorCodes.map(js).join(', ')}],`,
      `    excludedModelIdTokens: [${profile.excludedModelIdTokens.map(js).join(', ')}],`,
      '  },',
    ].join('\n')
  }).join('\n')
}

function renderVoiceConstants() {
  return Object.entries(VOICE_POLICIES).map(([vendorCode, policy]) => {
    const comment = vendorCode === 'elevenlabs'
      ? '/** ElevenLabs voices offered by every ElevenLabs speech model. */'
      : vendorCode === 'bytedance'
        ? '/** ByteDance voices offered by the Seed TTS models. */'
        : `/** Voices offered by the ${vendorCode} speech models. */`
    return [
      comment,
      `const ${policy.constant}: readonly CreativeModelVoiceOption[] = [`,
      ...policy.ids.map((id) => `  staticVoice(${js(id)}),`),
      '];',
    ].join('\n')
  }).join('\n\n')
}

function renderVendorImageParameters() {
  return `export const VENDOR_IMAGE_PARAMETERS: Readonly<Record<string, CreativeModelImageParameters>> = ${jsValue(IMAGE_POLICIES, '')};`
}

function renderVendorMusicParameters() {
  return `export const VENDOR_MUSIC_PARAMETERS: Readonly<Record<string, CreativeModelMusicParameters>> = ${jsValue(MUSIC_POLICIES, '')};`
}

function renderVendorVoiceParameters() {
  return [
    'export const VENDOR_VOICE_PARAMETERS: Readonly<Record<string, CreativeModelVoiceParameters>> = {',
    ...Object.entries(VOICE_POLICIES).flatMap(([vendorCode, policy]) => [
      `  ${vendorCode}: {`,
      `    voices: ${policy.constant}`,
      '  },',
    ]),
    '};',
  ].join('\n')
}

function renderVendorSfxParameters() {
  return `export const VENDOR_SFX_PARAMETERS: Readonly<Record<string, CreativeModelSfxParameters>> = ${jsValue(SFX_POLICIES, '')};`
}

function render(catalog, lists, videoProfiles) {
  const arrays = MODALITY_ORDER.map((modality) => {
    const body = lists[modality].map((row, order) => renderCatalogModel(modality, row, order, videoProfiles))
    const comments = modality === 'digital_human'
      ? [
          '/**',
          ' * Digital-human models.',
          ' *',
          ' * The ids are the real vendor model ids the generations adapter sends as',
          ' * `model_name` to the Kling avatar endpoint (and that the sdkwork-models',
          ' * catalog publishes). The previous `master_mode` / `fast_mode` / `basic_mode`',
          ' * ids were picker-only mode labels: not a catalog model, so the vendor',
          ' * rejected every avatar submit with an unknown model name.',
          ' */',
        ]
      : modality === 'action'
        ? [
            '/**',
            ' * Motion-mimicry models.',
            ' *',
            ' * Same alignment rule: `kling-v3` is the catalog model whose vendor profile',
            ' * declares the `motion_control` generation mode. The old `master` / `vivid` /',
            ' * `fast` ids were mode labels, never a Kling model id.',
            ' */',
          ]
        : []
    return [
      ...comments,
      `export const ${STATIC_SYMBOL[modality]}: CreativeModelDefinition[] = [`,
      ...body,
      '];',
    ].join('\n')
  }).join('\n\n')

  const defaults = MODALITY_ORDER.map((modality) => {
    const first = lists[modality][0]
    const id = first.modelId ?? first.id
    return `  ${modality}: ${js(id)},`
  }).join('\n')

  return `/**
 * Static baseline catalog.
 *
 * Seeded from the \`sdkwork-models\` repository catalog (\`models/\` +
 * \`catalogVersion\`) and materialized at build time. This is the default data
 * source for every creation mode: it works offline and before the first remote
 * sync. The remote sync layer may add, update, deprecate or remove models on top
 * of this baseline (see creativeModelCatalogService).
 *
 * Every entry is a real catalog model plus the vendor code the generations
 * command plane forwards as \`parameters.vendor\`, and only vendors the provider
 * adapter can dispatch appear. \`parameters\` carries the knobs the model
 * accepts (video modes / ratios / resolutions / duration, image size tiers,
 * music length, speech voices, sound-effect length): the picker offers only
 * those values, and the command carries only what the selected model supports.
 *
 * Source: sdkwork-models catalog ${catalog.catalogVersion} (generatedAt ${catalog.generatedAt}).
 * Regenerate with \`node scripts/generate-creative-model-catalog.mjs\`; do not edit by hand.
 */
import { translateCreativeModelCatalogText } from '../i18n/registry';
import type {
  CreativeModelDefinition,
  CreativeModelImageParameters,
  CreativeModelModality,
  CreativeModelMusicParameters,
  CreativeModelSelectionProfile,
  CreativeModelSfxParameters,
  CreativeModelVoiceParameters,
  CreativeModelVoiceOption,
} from './creativeModelCatalogTypes';

export const STATIC_CREATIVE_MODEL_CATALOG_VERSION = ${js(catalog.catalogVersion)};

/**
 * Attach the host-projected display copy to a catalog definition.
 *
 * \`label\` and \`desc\` stay plain string properties but are exposed as getters, so
 * a catalog row resolves the active language on every read instead of freezing
 * the locale it was imported with. Rows whose label is a brand name keep the
 * catalog text as the fallback when no translation key exists.
 *
 * @param definition - catalog row to localize in place.
 * @returns the same row, for chaining.
 */
export function localizeCreativeModelDefinition(
  definition: CreativeModelDefinition,
): CreativeModelDefinition {
  const fallbackLabel = definition.label;
  const fallbackDescription = definition.desc;
  Object.defineProperties(definition, {
    label: {
      configurable: true,
      enumerable: true,
      get: () => translateCreativeModelCatalogText(
        \`agents.creative.model.\${definition.id}.label\`,
        undefined,
        fallbackLabel,
      ),
    },
    desc: {
      configurable: true,
      enumerable: true,
      get: () => translateCreativeModelCatalogText(
        \`agents.creative.model.\${definition.id}.description\`,
        undefined,
        fallbackDescription,
      ),
    },
  });
  return definition;
}

type StaticCreativeModelInput = Omit<
  CreativeModelDefinition,
  'modality' | 'lifecycle' | 'label' | 'desc' | 'source' | 'order'
> & Partial<Pick<CreativeModelDefinition, 'lifecycle' | 'label' | 'desc'>>;

function staticModel(
  modality: CreativeModelModality,
  order: number,
  input: StaticCreativeModelInput,
): CreativeModelDefinition {
  return localizeCreativeModelDefinition({
    ...input,
    lifecycle: input.lifecycle ?? 'active',
    label: input.label ?? '',
    desc: input.desc ?? '',
    modality,
    source: 'static',
    order,
  });
}

/** One voice option whose display name resolves for the projected locale. */
function staticVoice(id: string): CreativeModelVoiceOption {
  return {
    id,
    get label() {
      return translateCreativeModelCatalogText(
        \`agents.creative.model.voice.\${id}.label\`,
        undefined,
        id,
      );
    },
  };
}

${renderVoiceConstants()}

${arrays}

export const STATIC_CREATIVE_MODELS: Readonly<
  Record<CreativeModelModality, readonly CreativeModelDefinition[]>
> = Object.freeze({
${MODALITY_ORDER.map((modality) => `  ${modality}: ${STATIC_SYMBOL[modality]},`).join('\n')}
});

/** Default selection per modality (first entry of each static catalog). */
export const STATIC_DEFAULT_MODEL_IDS: Readonly<
  Record<CreativeModelModality, string>
> = Object.freeze({
${defaults}
});

/**
 * Catalog selection rule per creation type.
 *
 * \`capability\` and \`outputModalities\` scope the picker to models that produce
 * this creation type; \`vendorCodes\` keeps only catalog vendors the generations
 * provider adapter dispatches. \`null\` means static-only.
 */
export const CREATIVE_MODEL_SELECTION_PROFILES: Readonly<
  Record<CreativeModelModality, CreativeModelSelectionProfile | null>
> = Object.freeze({
${renderProfiles()}
});

/** Creative modalities the remote sync covers, in deterministic order. */
export const REMOTE_SYNC_MODALITIES: readonly CreativeModelModality[] = [
${MODALITY_ORDER.filter((modality) => PROFILES[modality] !== null && PROFILES[modality] !== undefined).map((modality) => `  ${js(modality)},`).join('\n')}
];

/**
 * Per-vendor parameter defaults.
 *
 * The remote sync can list a catalog model this file does not carry yet (a
 * model published after the last regeneration). Its wire row carries no
 * parameter profile, so the picker falls back to the vendor surface policy
 * below instead of offering every knob at once.
 */
${renderVendorImageParameters()}

${renderVendorMusicParameters()}

${renderVendorVoiceParameters()}

${renderVendorSfxParameters()}

/** Conservative generation modes for an unprofiled model of each video vendor. */
export const VENDOR_VIDEO_GENERATION_MODES: Readonly<Record<string, readonly string[]>> = ${jsValue(VENDOR_VIDEO_FALLBACK_MODES, '')};

/**
 * Full composer generation modes the adapter dispatches per video vendor.
 * Runtime catalog profiles are intersected with this set, the same way these
 * static profiles were generated.
 *
 * The table mirrors the \`dispatch\` arms of
 * \`sdkwork-generations-provider-adapter/src/video.rs\` exactly. A mode listed
 * for a vendor the adapter cannot serve makes the picker offer a combination
 * that fails at submit time; a mode the adapter *can* serve but this table
 * omits makes a working surface unreachable.
 *
 * - \`openai\`    -> \`dispatch_openai\` (text / image / extend).
 * - \`google\`    -> \`dispatch_gemini\`: the reference and image surfaces need
 *   base64-encoded frames the generation command does not carry, so only
 *   text_to_video is dispatchable.
 * - \`kuaishou\`  -> \`dispatch_kling\`: \`start_end_frame\` maps onto \`image_tail\`.
 * - \`vidu\`      -> \`dispatch_vidu\`: reference_to_video and start_end_frame have
 *   dedicated surfaces.
 * - \`bytedance\` -> \`dispatch_volcengine\`: content parts tagged
 *   \`first_frame\` / \`last_frame\` / \`reference_image\`.
 */
export const VENDOR_VIDEO_ADAPTER_MODES: Readonly<Record<string, readonly string[]>> = ${jsValue(ADAPTER_VIDEO_MODES, '')};
`
}

if (!existsSync(modelsRoot)) {
  console.error(`sdkwork-models catalog not found at ${modelsRoot}`)
  console.error('Set SDKWORK_MODELS_ROOT to the sibling checkout\'s models directory.')
  process.exit(1)
}

const catalog = readJson(join(modelsRoot, 'index.json'))
const rows = catalogModels()
const videoProfiles = catalogVideoProfiles()
const lists = {}
for (const modality of MODALITY_ORDER) {
  if (STATIC_ONLY_PROFILES[modality] !== undefined) {
    lists[modality] = staticOnlyModels(modality, rows, videoProfiles)
  } else if (PROFILES[modality] === null) {
    lists[modality] = []
  } else {
    lists[modality] = modality === 'music'
      ? catalogOnlyMusicModels(rows)
      : modality === 'voice' ? voiceModels(rows) : modelsFor(modality, rows)
    // A video-capable catalog model can still be avatar- or motion-only; those
    // belong to the digital-human / action creation types.
    if (modality === 'video') {
      lists[modality] = lists[modality].filter((model) => {
        const video = videoParameters(model.vendorCode, videoProfiles.get(`${model.vendorCode}/${model.modelId}`))
        // The picker requires every listed video model to offer at least one
        // ratio and one resolution; wait for the catalog to publish them.
        return video !== undefined && video.aspectRatios.length > 0 && video.resolutions.length > 0
      })
    }
  }
  if (lists[modality].length === 0) {
    console.error(`no catalog model matches the ${modality} creation type`)
    process.exit(1)
  }
}

const output = render(catalog, lists, videoProfiles)

if (checkOnly) {
  if (!existsSync(target)) {
    console.error(`creative model catalog is missing: ${target}`)
    process.exit(1)
  }
  const current = readFileSync(target, 'utf8')
  if (current !== output) {
    console.error('creative model catalog is out of sync; regenerate with:')
    console.error('  node scripts/generate-creative-model-catalog.mjs')
    process.exit(1)
  }
  console.log('creative model catalog is in sync with sdkwork-models catalog ' + catalog.catalogVersion)
} else {
  writeFileSync(target, output)
  console.log(`creative model catalog from sdkwork-models ${catalog.catalogVersion}:`)
  for (const modality of MODALITY_ORDER) {
    console.log(`  ${modality}: ${lists[modality].length} models`)
  }
  console.log(`  -> ${target}`)
}
