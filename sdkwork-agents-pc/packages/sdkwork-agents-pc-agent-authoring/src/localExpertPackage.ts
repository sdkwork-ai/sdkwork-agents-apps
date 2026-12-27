/**
 * Local expert package reader shared by every agent-authoring surface.
 *
 * Mirrors the `sdkwork.expert-package.v1` archive contract owned by the
 * `sdkwork-agents` specification: bounded ZIP parsing without extraction,
 * manifest version validation, instruction files, and the agent attributes
 * mapped onto the editor configuration.
 */

export const LOCAL_EXPERT_PACKAGE_MAX_FILES = 2_000;
export const LOCAL_EXPERT_PACKAGE_MAX_UNCOMPRESSED_BYTES = 64 * 1024 * 1024;
export const LOCAL_EXPERT_PACKAGE_MAX_FILE_BYTES = 8 * 1024 * 1024;
export const LOCAL_EXPERT_PACKAGE_MAX_INSTRUCTIONS_CHARS = 200_000;

const VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/u;
const BARE_DIVISION_PATTERN = /^[a-z][a-z0-9-]{0,63}$/u;
const INSTRUCTION_FILES = [
  'INSTRUCTIONS.md',
  'instructions.md',
  'SYSTEM_PROMPT.md',
  'system-prompt.md',
  'system_prompt.md',
  'PROMPT.md',
  'prompt.md',
  'AGENTS.md',
  'agent.md',
  'PERSONA.md',
  'persona.md',
] as const;

export interface LocalExpertPackagePatch {
  readonly name?: string;
  readonly description?: string;
  readonly avatar?: string;
  readonly model?: string;
  readonly systemPrompt?: string;
  readonly temperature?: number;
  readonly memoryEnabled?: boolean;
  readonly memorySpaceId?: string;
  readonly knowledgeBaseIds?: string[];
  readonly knowledgeTopK?: number | null;
  readonly knowledgeMinScore?: number | null;
  readonly toolIds?: string[];
  readonly skillIds?: string[];
  readonly mcpServerKeys?: string[];
  readonly voiceIds?: string[];
  readonly welcomeMessage?: string;
  readonly suggestedPrompts?: string[];
  readonly debugMode?: boolean;
  readonly jsonMode?: boolean;
  readonly allowedRoleCodes?: string[];
}

export interface ParsedLocalExpertPackage {
  readonly format: 'sdkwork.expert-package.v1';
  readonly version: string;
  readonly entrypoint: string;
  readonly entrypointFound: boolean;
  readonly instructionsFile: string | null;
  readonly patch: LocalExpertPackagePatch;
  readonly warnings: readonly string[];
}

export class LocalExpertPackageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LocalExpertPackageError';
  }
}

function invalid(message: string): LocalExpertPackageError {
  return new LocalExpertPackageError(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function firstText(...values: readonly unknown[]): string {
  for (const value of values) {
    const resolved = text(value);
    if (resolved.length > 0) return resolved;
  }
  return '';
}

function numberValue(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function booleanValue(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function stringList(value: unknown): string[] | undefined {
  if (value === undefined || value === null) return undefined;
  const raw = Array.isArray(value) ? value : [value];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    const candidate = typeof entry === 'string'
      ? entry.trim()
      : isRecord(entry) ? firstText(entry.id, entry.key, entry.slug, entry.name) : '';
    if (candidate.length === 0) continue;
    const key = candidate.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(candidate);
  }
  return result;
}

interface ZipEntry {
  readonly path: string;
  readonly method: number;
  readonly compressedSize: number;
  readonly uncompressedSize: number;
  readonly localHeaderOffset: number;
}

interface ZipIndex {
  readonly bytes: Uint8Array;
  readonly view: DataView;
  readonly entries: ReadonlyMap<string, ZipEntry>;
}

function normalizeEntryPath(raw: string): string {
  const candidate = raw.replaceAll('\\', '/').replace(/^\.\//u, '');
  if (candidate.length === 0 || candidate.startsWith('/') || candidate.includes('\0')) {
    throw invalid('The package contains an invalid archive path.');
  }
  if (/^[A-Za-z]:\//u.test(candidate)) throw invalid('The package contains an absolute archive path.');
  if (candidate.split('/').some((segment) => segment === '' || segment === '.' || segment === '..')) {
    throw invalid(`The package entry path is not normalized: ${raw}.`);
  }
  return candidate;
}

function parseZip(bytes: Uint8Array): ZipIndex {
  if (bytes.byteLength < 22) throw invalid('The uploaded file is not a valid ZIP archive.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minOffset = Math.max(0, bytes.byteLength - 65_557);
  let eocd = -1;
  for (let offset = bytes.byteLength - 22; offset >= minOffset; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) throw invalid('The uploaded file is not a valid ZIP archive.');
  if (view.getUint16(eocd + 4, true) !== 0 || view.getUint16(eocd + 6, true) !== 0) {
    throw invalid('Multi-disk ZIP archives are not supported.');
  }
  const totalEntries = view.getUint16(eocd + 10, true);
  if (totalEntries === 0xffff) throw invalid('ZIP64 archives are not supported.');
  if (totalEntries > LOCAL_EXPERT_PACKAGE_MAX_FILES) {
    throw invalid(`The package contains more than ${LOCAL_EXPERT_PACKAGE_MAX_FILES} files.`);
  }
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (centralOffset + centralSize > bytes.byteLength) {
    throw invalid('The ZIP central directory extends past the archive.');
  }
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const entries = new Map<string, ZipEntry>();
  let offset = centralOffset;
  let totalUncompressed = 0;
  for (let index = 0; index < totalEntries; index += 1) {
    if (offset + 46 > bytes.byteLength || view.getUint32(offset, true) !== 0x02014b50) {
      throw invalid('The ZIP central directory is corrupted.');
    }
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localHeaderOffset = view.getUint32(offset + 42, true);
    const nameStart = offset + 46;
    const nameEnd = nameStart + nameLength;
    if (nameEnd + extraLength + commentLength > bytes.byteLength) {
      throw invalid('The ZIP central directory entry is truncated.');
    }
    if ((flags & 0x0001) !== 0) throw invalid('Encrypted ZIP entries are not supported.');
    const rawName = decoder.decode(bytes.subarray(nameStart, nameEnd));
    offset = nameEnd + extraLength + commentLength;
    if (rawName.endsWith('/')) continue;
    const path = normalizeEntryPath(rawName);
    if (method !== 0 && method !== 8) throw invalid(`Unsupported ZIP compression method ${method} for ${path}.`);
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
      throw invalid('ZIP64 entries are not supported.');
    }
    if (uncompressedSize > LOCAL_EXPERT_PACKAGE_MAX_FILE_BYTES) {
      throw invalid(`The package entry ${path} exceeds the single-file size limit.`);
    }
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > LOCAL_EXPERT_PACKAGE_MAX_UNCOMPRESSED_BYTES) {
      throw invalid('The package exceeds the uncompressed size limit.');
    }
    if (entries.has(path)) throw invalid(`The package contains a duplicate entry: ${path}.`);
    entries.set(path, { path, method, compressedSize, uncompressedSize, localHeaderOffset });
  }
  return { bytes, view, entries };
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readEntry(index: ZipIndex, entry: ZipEntry): Promise<Uint8Array> {
  const offset = entry.localHeaderOffset;
  if (offset + 30 > index.bytes.byteLength || index.view.getUint32(offset, true) !== 0x04034b50) {
    throw invalid(`The ZIP local header for ${entry.path} is corrupted.`);
  }
  const nameLength = index.view.getUint16(offset + 26, true);
  const extraLength = index.view.getUint16(offset + 28, true);
  const dataStart = offset + 30 + nameLength + extraLength;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > index.bytes.byteLength) throw invalid(`The ZIP entry ${entry.path} extends past the archive.`);
  const compressed = index.bytes.subarray(dataStart, dataEnd);
  let output: Uint8Array;
  if (entry.method === 0) {
    output = compressed;
  } else {
    try {
      output = await inflateRaw(compressed);
    } catch (error: unknown) {
      void error;
      throw invalid(`The ZIP entry ${entry.path} could not be inflated.`);
    }
  }
  if (output.byteLength > LOCAL_EXPERT_PACKAGE_MAX_FILE_BYTES) {
    throw invalid(`The ZIP entry ${entry.path} expands past the single-file size limit.`);
  }
  return output;
}

function findPath(paths: readonly string[], wanted: string): string | undefined {
  if (paths.includes(wanted)) return wanted;
  const suffix = `/${wanted}`;
  const matches = paths.filter((path) => path.endsWith(suffix));
  return matches.length === 1 ? matches[0] : undefined;
}

function findSibling(entrypointPath: string, paths: readonly string[], candidate: string): string | undefined {
  const slash = entrypointPath.lastIndexOf('/');
  const directory = slash >= 0 ? entrypointPath.slice(0, slash + 1) : '';
  const relative = `${directory}${candidate}`;
  if (paths.includes(relative)) return relative;
  const root = findPath(paths, candidate);
  if (root !== undefined) return root;
  const suffix = `/${candidate}`;
  const matches = paths.filter((path) => path.endsWith(suffix));
  return matches.length === 1 ? matches[0] : undefined;
}

function normalizeEntrypoint(value: string): string {
  const trimmed = value.trim().replaceAll('\\', '/').replace(/^\/+|\/+$/gu, '');
  return trimmed.length === 0 ? 'manifest.json' : normalizeEntryPath(trimmed);
}

function mapPatch(manifest: Record<string, unknown>, instructions: string | undefined): LocalExpertPackagePatch {
  let nested: Record<string, unknown> = {};
  if (isRecord(manifest.agent)) nested = manifest.agent;
  else if (isRecord(manifest.expert)) nested = manifest.expert;
  const raw: Record<string, unknown> = { ...manifest, ...nested };
  const memory = isRecord(raw.memory) ? raw.memory : {};
  const knowledge = isRecord(raw.knowledge) ? raw.knowledge : {};
  const patch: Record<string, unknown> = {};
  const name = firstText(raw.name, raw.display_name, raw.displayName);
  if (name.length > 0) patch.name = name;
  const description = firstText(raw.description, raw.summary);
  if (description.length > 0) patch.description = description;
  const avatar = firstText(raw.avatar, raw.avatarUrl, raw.avatar_url);
  if (avatar.length > 0) patch.avatar = avatar;
  const model = firstText(raw.model, raw.modelId, raw.model_id, isRecord(raw.model) ? raw.model.id : undefined);
  if (model.length > 0) patch.model = model;
  const systemPrompt = firstText(
    raw.systemPrompt,
    raw.system_prompt,
    raw.prompt,
    raw.persona,
    raw.instructions,
    instructions,
  );
  if (systemPrompt.length > 0) patch.systemPrompt = systemPrompt.slice(0, LOCAL_EXPERT_PACKAGE_MAX_INSTRUCTIONS_CHARS);
  const temperature = numberValue(raw.temperature);
  if (temperature !== undefined) patch.temperature = Math.min(2, Math.max(0, temperature));
  const memoryEnabled = booleanValue(raw.memoryEnabled ?? raw.memory_enabled ?? raw.longTermMemory ?? memory.enabled);
  if (memoryEnabled !== undefined) patch.memoryEnabled = memoryEnabled;
  const memorySpaceId = firstText(raw.memorySpaceId, raw.memory_space_id, raw.memorySpace, memory.spaceId, memory.space_id, memory.id);
  if (memorySpaceId.length > 0) patch.memorySpaceId = memorySpaceId;
  const knowledgeBaseIds = stringList(
    raw.knowledgeBaseIds ?? raw.knowledge_base_ids ?? raw.knowledgeBases ?? raw.knowledge_bases
      ?? knowledge.baseIds ?? knowledge.base_ids ?? knowledge.ids ?? knowledge.bases,
  );
  if (knowledgeBaseIds !== undefined) patch.knowledgeBaseIds = knowledgeBaseIds;
  const topK = numberValue(raw.knowledgeTopK ?? raw.knowledge_top_k ?? knowledge.topK ?? knowledge.top_k);
  if (topK !== undefined) patch.knowledgeTopK = Math.round(Math.min(32, Math.max(1, topK)));
  const minScore = numberValue(raw.knowledgeMinScore ?? raw.knowledge_min_score ?? knowledge.minScore ?? knowledge.min_score);
  if (minScore !== undefined) patch.knowledgeMinScore = Math.min(1, Math.max(0, minScore));
  const toolIds = stringList(raw.toolIds ?? raw.tool_ids ?? raw.tools);
  if (toolIds !== undefined) patch.toolIds = toolIds;
  const skillIds = stringList(raw.skillIds ?? raw.skill_ids ?? raw.skills);
  if (skillIds !== undefined) patch.skillIds = skillIds;
  const mcpServerKeys = stringList(raw.mcpServerKeys ?? raw.mcp_server_keys ?? raw.mcpServers ?? raw.mcp_servers ?? raw.mcp);
  if (mcpServerKeys !== undefined) patch.mcpServerKeys = mcpServerKeys;
  const voiceIds = stringList(raw.voiceIds ?? raw.voice_ids ?? raw.voices ?? raw.voice);
  if (voiceIds !== undefined) patch.voiceIds = voiceIds;
  const welcomeMessage = firstText(raw.welcomeMessage, raw.welcome_message, raw.greeting);
  if (welcomeMessage.length > 0) patch.welcomeMessage = welcomeMessage;
  const suggestedPrompts = stringList(raw.suggestedPrompts ?? raw.suggested_prompts ?? raw.starterPrompts ?? raw.starter_prompts ?? raw.starters);
  if (suggestedPrompts !== undefined) patch.suggestedPrompts = suggestedPrompts;
  const debugMode = booleanValue(raw.debugMode ?? raw.debug_mode);
  if (debugMode !== undefined) patch.debugMode = debugMode;
  const jsonMode = booleanValue(raw.jsonMode ?? raw.json_mode);
  if (jsonMode !== undefined) patch.jsonMode = jsonMode;
  const allowedRoleCodes = stringList(raw.allowedRoleCodes ?? raw.allowed_role_codes);
  if (allowedRoleCodes !== undefined) patch.allowedRoleCodes = allowedRoleCodes;
  return patch as LocalExpertPackagePatch;
}

export async function parseLocalExpertPackage(file: Blob, entrypoint: string): Promise<ParsedLocalExpertPackage> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const index = parseZip(bytes);
  const paths = [...index.entries.keys()];
  const wanted = normalizeEntrypoint(entrypoint);
  const resolved = findPath(paths, wanted);
  const warnings: string[] = [];
  let manifest: Record<string, unknown> = {};
  let instructions: string | undefined;
  let instructionsFile: string | null = null;

  if (resolved !== undefined) {
    const entry = index.entries.get(resolved);
    if (entry === undefined) throw invalid(`The package entrypoint is missing: ${wanted}.`);
    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(await readEntry(index, entry));
    if (/\.json$/iu.test(resolved)) {
      try {
        const parsed: unknown = JSON.parse(decoded);
        if (isRecord(parsed)) manifest = parsed;
        else warnings.push('The package manifest is not a JSON object; only instructions were read.');
      } catch (error: unknown) {
        void error;
        warnings.push('The package manifest is not valid JSON; only instructions were read.');
      }
    } else if (decoded.trim().length > 0) {
      instructions = decoded.trim();
      instructionsFile = resolved;
    }
  } else {
    warnings.push(`The package does not contain the declared entrypoint ${wanted}.`);
    const root = findPath(paths, 'manifest.json') ?? findPath(paths, 'expert.json');
    if (root !== undefined) {
      const entry = index.entries.get(root);
      if (entry !== undefined) {
        try {
          const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: false }).decode(await readEntry(index, entry)));
          if (isRecord(parsed)) manifest = parsed;
        } catch (error: unknown) {
          void error;
          warnings.push('The package root manifest is not valid JSON.');
        }
      }
    }
  }

  const declared = firstText(manifest.instructionsFile, manifest.instructions_file, manifest.promptFile, manifest.prompt_file);
  if (instructions === undefined && declared.length > 0) {
    const candidate = findSibling(resolved ?? wanted, paths, declared);
    const entry = candidate === undefined ? undefined : index.entries.get(candidate);
    if (candidate !== undefined && entry !== undefined) {
      const content = new TextDecoder('utf-8', { fatal: false }).decode(await readEntry(index, entry)).trim();
      if (content.length > 0) {
        instructions = content;
        instructionsFile = candidate;
      }
    }
  }
  if (instructions === undefined) {
    for (const candidate of INSTRUCTION_FILES) {
      const found = findSibling(resolved ?? wanted, paths, candidate);
      const entry = found === undefined ? undefined : index.entries.get(found);
      if (found === undefined || entry === undefined) continue;
      const content = new TextDecoder('utf-8', { fatal: false }).decode(await readEntry(index, entry)).trim();
      if (content.length > 0) {
        instructions = content;
        instructionsFile = found;
        break;
      }
    }
  }

  const manifestVersion = firstText(
    manifest.version,
    manifest.packageVersion,
    manifest.package_version,
    isRecord(manifest.agent) ? manifest.agent.version : undefined,
    isRecord(manifest.expert) ? manifest.expert.version : undefined,
  );
  let version = manifestVersion.length > 0 && VERSION_PATTERN.test(manifestVersion) ? manifestVersion : '';
  if (version.length === 0) {
    if (manifestVersion.length > 0) warnings.push(`The package version "${manifestVersion}" is not semantic; version 1.0.0 is recorded.`);
    version = '1.0.0';
  }
  return {
    format: 'sdkwork.expert-package.v1',
    version,
    entrypoint: resolved ?? wanted,
    entrypointFound: resolved !== undefined,
    instructionsFile,
    patch: mapPatch(manifest, instructions),
    warnings,
  };
}

/** True when a value is a safe bare professional category code. */
export function isLocalExpertDivisionCode(value: string): boolean {
  return BARE_DIVISION_PATTERN.test(value);
}
