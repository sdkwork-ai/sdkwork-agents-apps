import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('../src/AgentSelectionDialog.tsx', import.meta.url), 'utf8');
const entry = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('exports the host-agnostic selection dialog and its typed props', () => {
  for (const name of ['AgentSelectionDialog', 'AgentSelectionDialogProps', 'AgentSelectionDialogLabels', 'AgentSelectionItem']) {
    assert.match(entry, new RegExp(`\\b${name}\\b`, 'u'));
  }
  assert.equal(manifest.dependencies, undefined, 'no data, transport or host UI dependency belongs in this UI package');
  assert.equal(manifest.sdkwork.surface, 'shared');
});

test('defaults to multi-select, uses an accessible modal portal and keeps a draft', () => {
  assert.match(source, /multiple = true/u);
  assert.match(source, /createPortal\(dialog, document\.body\)/u);
  assert.match(source, /aria-modal="true"/u);
  assert.match(source, /type=\{multiple \? 'checkbox' : 'radio'\}/u);
  assert.match(source, /onConfirm\(selectable\)/u);
  assert.match(source, /data-selection-remove/u);
  assert.match(source, /className=\{`sdkwork-selection-row[^\n]+\n\s*<input type=\{multiple \? 'checkbox' : 'radio'\}/u);
  assert.match(source, /nestedDialogOpen/u);
  assert.match(source, /data-selection-remove[^]*\.focus\(\)/u);
  assert.doesNotMatch(source, /\bfetch\b|localStorage|sessionStorage/u);
});
