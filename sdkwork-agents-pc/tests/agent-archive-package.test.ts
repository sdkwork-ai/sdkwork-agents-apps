import assert from 'node:assert/strict';
import test from 'node:test';

import {
  AGENT_ARCHIVE_MAX_BYTES,
  formatAgentArchiveSize,
  isAgentArchiveFile,
} from '../packages/sdkwork-agents-pc-agent-authoring/src/agentArchivePackage';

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
