/**
 * Contract test: the PC color mode equals the H5 color mode.
 *
 * `THEME_DARKMODE_SPEC.md` section 2.2 requires every client to use the same
 * dark token set, and section 4 requires every raw light utility to be paired
 * with a dark counterpart. This test pins both:
 *
 * 1. the PC `--ag-color-*` dark block equals the H5 `--color-*` dark block for
 *    every role the two clients share, so the PC canvas/panel ladder cannot
 *    drift from the H5 one;
 * 2. the hex values used by `dark:` utilities are a subset of the spec palette,
 *    so no ad-hoc dark tone can be reintroduced;
 * 3. the color mode is resolved in exactly one owner (the theme provider or the
 *    boot anti-flash script), never by a feature component.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const h5IndexCssPath = path.resolve(appRoot, '../sdkwork-agents-h5/src/index.css');
const pcIndexCssPath = path.join(appRoot, 'src/index.css');
const themeContextPath = path.join('packages/sdkwork-agents-pc-commons/src/theme/ThemeContext.tsx');

/** Roles shared by both clients: PC token name -> H5 token name. */
const SHARED_ROLES = {
  '--ag-color-primary': '--color-primary',
  '--ag-color-primary-hover': '--color-primary-hover',
  '--ag-color-primary-pressed': '--color-primary-pressed',
  '--ag-color-primary-subtle': '--color-primary-subtle',
  '--ag-color-primary-on': '--color-primary-on',
  '--ag-color-background': '--color-background',
  '--ag-color-surface': '--color-surface',
  '--ag-color-surface-muted': '--color-surface-muted',
  '--ag-color-surface-strong': '--color-surface-strong',
  '--ag-color-text-primary': '--color-text-primary',
  '--ag-color-text-secondary': '--color-text-secondary',
  '--ag-color-text-tertiary': '--color-text-tertiary',
  '--ag-color-icon-default': '--color-icon-default',
  '--ag-color-icon-strong': '--color-icon-strong',
  '--ag-color-icon-active': '--color-icon-active',
  '--ag-color-icon-on-primary': '--color-icon-on-primary',
  '--ag-color-icon-disabled': '--color-icon-disabled',
  '--ag-color-icon-danger': '--color-icon-danger',
  '--ag-color-icon-success': '--color-icon-success',
  '--ag-color-icon-warning': '--color-icon-warning',
  '--ag-color-success': '--color-success',
  '--ag-color-warning': '--color-warning',
  '--ag-color-danger': '--color-danger',
  '--ag-color-success-bg': '--color-success-bg',
  '--ag-color-warning-bg': '--color-warning-bg',
  '--ag-color-warning-text': '--color-warning-text',
  '--ag-color-danger-bg': '--color-danger-bg',
  '--ag-color-scrim': '--color-scrim',
};

/** The spec dark ladder, brand steps, status steps, and the code accent. */
const SPEC_DARK_HEXES = new Set([
  '#151517', // canvas
  '#1B1B1E', // panel
  '#202024', // panel-muted
  '#26262A', // elevated
  '#F2F3F5', // text primary
  '#B4B7BE', // text secondary
  '#8A8E96', // text tertiary
  '#E5E6EB', // text on raised step
  '#4080FF', // brand primary (dark)
  '#6AA0FF', // brand hover (dark)
  '#16305C', // brand soft (dark)
  '#23C343', // success (dark)
  '#FF9A2E', // warning (dark)
  '#FF7875', // danger (dark)
  '#FF85C0', // markdown inline-code accent (dark)
]);

/** Values are compared by their numeric channels so `rgb(0 0 0 / 60%)` equals `rgba(0,0,0,0.6)`. */
function tokenBlockValues(css, blockSelectorRegex) {
  const block = blockSelectorRegex.exec(css);
  assert.ok(block, `token block not found: ${blockSelectorRegex}`);
  const body = block[1];
  const values = new Map();
  for (const match of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    values.set(match[1], match[2].trim());
  }
  return values;
}

function numbersOf(value) {
  // `rgb(0 0 0 / 60%)` and `rgba(0, 0, 0, 0.6)` are the same color; compare the
  // channel sequence with percentages normalized to fractions.
  const normalized = value.replace(/(\d+(?:\.\d+)?)%/g, (_match, number) => String(Number(number) / 100));
  const numbers = normalized.match(/-?\d+(?:\.\d+)?/g) ?? [];
  return numbers.map((number) => Number(number)).join(' ');
}

function walkSources(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', 'lib', '.sdkwork', 'tmp', 'tests', 'public'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSources(full, acc);
    else if (/\.(tsx|ts|css)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) acc.push(full);
  }
  return acc;
}

test('PC dark tokens equal the H5 dark tokens for every shared role', () => {
  const pcCss = readFileSync(pcIndexCssPath, 'utf8');
  const h5Css = readFileSync(h5IndexCssPath, 'utf8');
  const pcDark = tokenBlockValues(pcCss, /\.dark,\s*\[data-sdk-color-mode="dark"\],\s*\[data-ag-color-mode="dark"\]\s*\{([\s\S]*?)\}/);
  const h5Dark = tokenBlockValues(h5Css, /:root\[data-theme="dark"\]\s*\{([\s\S]*?)\}/);

  const mismatches = [];
  for (const [pcToken, h5Token] of Object.entries(SHARED_ROLES)) {
    const pcValue = pcDark.get(pcToken);
    const h5Value = h5Dark.get(h5Token);
    assert.ok(pcValue, `PC dark block is missing ${pcToken}`);
    assert.ok(h5Value, `H5 dark block is missing ${h5Token}`);
    if (numbersOf(pcValue) !== numbersOf(h5Value)) {
      mismatches.push(`${pcToken}=${pcValue} vs ${h5Token}=${h5Value}`);
    }
  }
  assert.deepEqual(mismatches, [], `dark token drift between PC and H5: ${mismatches.join(', ')}`);
});

test('PC dark canvas is the neutral near-black and the ladder steps up', () => {
  const pcCss = readFileSync(pcIndexCssPath, 'utf8');
  const pcDark = tokenBlockValues(pcCss, /\.dark,\s*\[data-sdk-color-mode="dark"\],\s*\[data-ag-color-mode="dark"\]\s*\{([\s\S]*?)\}/);
  assert.equal(pcDark.get('--ag-color-background'), '#151517');
  assert.equal(pcDark.get('--ag-color-surface'), '#1b1b1e');
  assert.equal(pcDark.get('--ag-color-surface-muted'), '#202024');
  assert.equal(pcDark.get('--ag-color-surface-strong'), '#26262a');
  // A navy-shifted canvas is a conformance failure (spec section 2.2).
  for (const token of ['--ag-color-background', '--ag-color-surface', '--ag-color-surface-muted', '--ag-color-surface-strong']) {
    const value = pcDark.get(token);
    assert.match(value, /^#[0-9a-f]{6}$/i, `${token} must be a neutral hex, got ${value}`);
    const red = Number.parseInt(value.slice(1, 3), 16);
    const green = Number.parseInt(value.slice(3, 5), 16);
    const blue = Number.parseInt(value.slice(5, 7), 16);
    assert.ok(Math.abs(red - green) <= 4 && Math.abs(green - blue) <= 6, `${token}=${value} is not neutral`);
  }
});

test('the pre-paint OS fallback carries the same dark tokens', () => {
  const pcCss = readFileSync(pcIndexCssPath, 'utf8');
  const dark = tokenBlockValues(pcCss, /\.dark,\s*\[data-sdk-color-mode="dark"\],\s*\[data-ag-color-mode="dark"\]\s*\{([\s\S]*?)\}/);
  const fallback = tokenBlockValues(
    pcCss,
    /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\.light\)[^{]*\{([\s\S]*?)\}\s*\}/,
  );
  const missing = [];
  const drifted = [];
  for (const [token, value] of dark) {
    const fallbackValue = fallback.get(token);
    if (fallbackValue === undefined) missing.push(token);
    else if (numbersOf(fallbackValue) !== numbersOf(value)) drifted.push(`${token}: ${fallbackValue} vs ${value}`);
  }
  assert.deepEqual(missing, [], `pre-paint fallback is missing ${missing.join(', ')}`);
  assert.deepEqual(drifted, [], `pre-paint fallback drifted from the dark block: ${drifted.join(', ')}`);
});

test('every dark utility uses a palette value from the spec', () => {
  const offenders = [];
  for (const file of walkSources(path.join(appRoot, 'src')).concat(walkSources(path.join(appRoot, 'packages')))) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/dark:[^"'\s`]*#([0-9A-Fa-f]{3,8})/g)) {
      const raw = match[1].toUpperCase();
      const hex = raw.length === 3 ? `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}` : `#${raw.slice(0, 6)}`;
      if (!SPEC_DARK_HEXES.has(hex)) {
        offenders.push(`${path.relative(appRoot, file)}: ${hex}`);
      }
    }
  }
  assert.deepEqual(offenders, [], `ad-hoc dark palette values: ${offenders.slice(0, 12).join(', ')}`);
});

test('the dark variant is bound to the class-based mode root', () => {
  const pcCss = readFileSync(pcIndexCssPath, 'utf8');
  assert.match(pcCss, /@custom-variant dark \(&:is\(\.dark, \.dark \*\)\);/);
  assert.match(pcCss, /@custom-variant sdk-dark \(&:is\(\[data-sdk-color-mode="dark"\]/);
});

test('the OS preference is read only by the theme owner and the boot script', () => {
  const owners = new Set([themeContextPath, 'index.html']);
  const offenders = [];
  for (const file of walkSources(path.join(appRoot, 'src')).concat(walkSources(path.join(appRoot, 'packages')))) {
    const relative = path.relative(appRoot, file).split(path.sep).join('/');
    if (relative === 'src/index.css') continue;
    const source = readFileSync(file, 'utf8');
    if (!/prefers-color-scheme/.test(source)) continue;
    if (!owners.has(relative) && !owners.has(path.relative(appRoot, file))) {
      offenders.push(relative);
    }
  }
  const html = readFileSync(path.join(appRoot, 'index.html'), 'utf8');
  assert.ok(/prefers-color-scheme/.test(html), 'index.html must carry the boot anti-flash resolver');
  assert.deepEqual(offenders, [], `mode resolved outside the owner: ${offenders.join(', ')}`);
});
