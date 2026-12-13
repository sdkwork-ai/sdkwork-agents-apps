/**
 * Settings dialog presentation contract
 * (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3 and
 * `specs/client-theme.spec.json`).
 *
 * The workbench opens settings from the account entry in the rail, so the
 * surface is a modal dialog rather than a page takeover. This test pins the
 * structure the accessibility tree and automation depend on: one labelled
 * dialog, a dismiss control, the cross-client page identity, and flat
 * scrim-based presentation with no elevation.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { SettingsDialog } from '../src/settings/SettingsDialog';

interface RenderOptions {
  description?: string;
  pageId?: string;
}

function renderDialog({
  description = '管理账户、偏好与应用行为。',
  pageId = 'app.agents.settings.index',
}: RenderOptions = {}): string {
  return renderToStaticMarkup(
    <SettingsDialog
      closeLabel="关闭设置"
      description={description}
      onClose={() => {}}
      pageId={pageId}
      title="设置中心"
    >
      <div data-testid="settings-body" />
    </SettingsDialog>,
  );
}

test('settings dialog is one labelled modal dialog', () => {
  const html = renderDialog();

  assert.match(html, /role="dialog"/u);
  assert.match(html, /aria-modal="true"/u);
  assert.match(html, /data-page-id="app\.agents\.settings\.index"/u);
  assert.match(html, /data-testid="settings-body"/u);
  assert.match(html, /aria-label="关闭设置"/u);

  const labelledBy = /aria-labelledby="([^"]+)"/u.exec(html)?.[1];
  const describedBy = /aria-describedby="([^"]+)"/u.exec(html)?.[1];
  assert.ok(labelledBy, 'the dialog must be labelled by its heading');
  assert.ok(describedBy, 'the dialog must be described by its summary');
  assert.ok(html.includes(`id="${labelledBy}"`), 'the labelling heading must exist');
  assert.ok(html.includes(`id="${describedBy}"`), 'the describing summary must exist');
  assert.equal(
    html.split('设置中心').length - 1,
    1,
    'the title renders in the dialog header only',
  );
});

test('settings dialog sits on the theme scrim without elevation or page takeover', () => {
  const html = renderDialog();

  assert.match(html, /bg-\[var\(--ag-color-scrim\)\]/u);
  assert.doesNotMatch(html, /\bshadow-/u, 'the flat theme carries no elevation');
  assert.doesNotMatch(
    html,
    /bg-\[var\(--ag-color-background\)\]/u,
    'the dialog must not paint the full page canvas',
  );
  assert.match(html, /max-h-\[680px\]/u, 'the dialog is bounded instead of full-bleed');
});

test('settings dialog drops the description wiring when there is no summary', () => {
  const html = renderToStaticMarkup(
    <SettingsDialog closeLabel="Close settings" onClose={() => {}} title="Settings">
      <div />
    </SettingsDialog>,
  );

  assert.doesNotMatch(html, /aria-describedby=/u);
});
