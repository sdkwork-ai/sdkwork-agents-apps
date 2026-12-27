import assert from 'node:assert/strict';
import test from 'node:test';

import {
  AGENT_ARCHIVE_MAX_BYTES,
  formatAgentArchiveSize,
  isAgentArchiveFile,
} from '../packages/sdkwork-agents-pc-agent-authoring/src/agentArchivePackage';
import {
  LocalExpertPackageError,
  parseLocalExpertPackage,
} from '../packages/sdkwork-agents-pc-agent-authoring/src/localExpertPackage';

function file(name: string, size: number): Pick<File, 'name' | 'size'> {
  return { name, size };
}

test('accepts a non-empty zip inside the size limit', () => {
  assert.equal(isAgentArchiveFile(file('agent.zip', 1024)), true);
  assert.equal(isAgentArchiveFile(file('AGENT.ZIP', 1)), true);
  assert.equal(isAgentArchiveFile(file('agent.zip', AGENT_ARCHIVE_MAX_BYTES)), true);
});

test('rejects a wrong extension, an empty file or an oversized archive', () => {
  assert.equal(isAgentArchiveFile(file('agent.rar', 1024)), false);
  assert.equal(isAgentArchiveFile(file('agent.zip', 0)), false);
  assert.equal(isAgentArchiveFile(file('agent.zip', AGENT_ARCHIVE_MAX_BYTES + 1)), false);
});

test('formats the wire and browser size forms the same way', () => {
  assert.equal(formatAgentArchiveSize(2 * 1024 * 1024), '2.0 MiB');
  assert.equal(formatAgentArchiveSize(String(1536 * 1024)), '1.5 MiB');
  assert.equal(formatAgentArchiveSize(2048), '2 KiB');
  assert.equal(formatAgentArchiveSize(undefined), null);
  assert.equal(formatAgentArchiveSize(''), null);
  assert.equal(formatAgentArchiveSize('not-a-size'), null);
  assert.equal(formatAgentArchiveSize(0), null);
});

function buildZip(entries: Record<string, string>): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(entries)) {
    const nameBytes = encoder.encode(name);
    const raw = encoder.encode(content);
    const local = new Uint8Array(30 + nameBytes.length + raw.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint32(18, raw.length, true);
    localView.setUint32(22, raw.length, true);
    localView.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(raw, 30 + nameBytes.length);
    localParts.push(local);
    const central = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint32(20, raw.length, true);
    centralView.setUint32(24, raw.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);
    offset += local.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  eocdView.setUint32(0, 0x06054b50, true);
  eocdView.setUint16(8, centralParts.length, true);
  eocdView.setUint16(10, centralParts.length, true);
  eocdView.setUint32(12, centralSize, true);
  eocdView.setUint32(16, offset, true);
  const output = new Uint8Array(offset + centralSize + eocd.length);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return new Blob([output], { type: 'application/zip' });
}

test('parses a local expert package into the editor attributes', async () => {
  const parsed = await parseLocalExpertPackage(buildZip({
    'openclaw/manifest.json': JSON.stringify({
      version: '2.2.0',
      name: 'Package expert',
      description: 'From package',
      model: 'deepseek-v4',
      temperature: 0.4,
      memory: { enabled: true, spaceId: 'space-1' },
      knowledgeBaseIds: ['kb.one'],
      knowledgeTopK: 5,
      knowledgeMinScore: 0.3,
      voiceIds: ['voice.one'],
      mcpServers: ['mcp.one'],
      instructionsFile: 'PROMPT.md',
    }),
    'openclaw/PROMPT.md': 'You are the packaged expert.',
  }), 'openclaw/manifest.json');
  assert.equal(parsed.version, '2.2.0');
  assert.equal(parsed.patch.systemPrompt, 'You are the packaged expert.');
  assert.equal(parsed.patch.model, 'deepseek-v4');
  assert.equal(parsed.patch.memoryEnabled, true);
  assert.equal(parsed.patch.memorySpaceId, 'space-1');
  assert.deepEqual(parsed.patch.knowledgeBaseIds, ['kb.one']);
  assert.deepEqual(parsed.patch.voiceIds, ['voice.one']);
  assert.deepEqual(parsed.patch.mcpServerKeys, ['mcp.one']);
});

test('rejects malformed and path-escaping archives', async () => {
  await assert.rejects(
    () => parseLocalExpertPackage(new Blob(['not-a-zip']), 'manifest.json'),
    (error) => error instanceof LocalExpertPackageError,
  );
  await assert.rejects(
    () => parseLocalExpertPackage(buildZip({ '../escape.txt': 'x', 'manifest.json': '{}' }), 'manifest.json'),
    (error) => error instanceof LocalExpertPackageError,
  );
});
