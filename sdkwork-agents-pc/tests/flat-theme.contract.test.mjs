/**
 * Contract test: the PC client stays flat.
 *
 * `specs/client-theme.spec.json` (theme `tech-blue-flat`) states "Flat: no drop
 * shadows, no gradients, no glossy overlays" and its verification rules forbid
 * any gradient background on the shell or primary surfaces. Large color ramps
 * age badly and read as decoration rather than hierarchy, so flat fills are the
 * contract, not a preference.
 *
 * The only exempt gradient is the canvas coordinate grid: `radial-gradient(circle
 * at 1px 1px, ...)` paints isolated dots, never a color ramp.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** A Tailwind gradient utility (`bg-gradient-to-r`, `bg-linear-to-b`, `bg-radial`). */
const GRADIENT_UTILITY = /\bbg-(?:gradient-to-[a-z]+|linear-[a-z]+|radial|conic)\b/;
/** A CSS gradient function inside a className or a `style` object. */
const INLINE_GRADIENT = /\b(?:linear|radial|conic)-gradient\(/;
/** An SVG gradient definition, which would be referenced through `url(#...)`. */
const SVG_GRADIENT = /<(?:linearGradient|radialGradient)\b/;
/** The canvas dot grid, which renders one 1.5px dot per tile and no ramp. */
const CANVAS_GRID = /radial-gradient\(\s*circle at 1px 1px,/;

function walkSources(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', 'lib', '.sdkwork', 'tmp', 'tests', 'public'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSources(full, acc);
    else if (/\.(tsx|ts|css)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) acc.push(full);
  }
  return acc;
}

test('no decorative gradient remains in the PC client', () => {
  const offenders = [];
  const files = walkSources(path.join(appRoot, 'src')).concat(walkSources(path.join(appRoot, 'packages')));

  for (const file of files) {
    const relative = path.relative(appRoot, file).split(path.sep).join('/');
    const lines = readFileSync(file, 'utf8').split(/\r?\n/u);
    lines.forEach((line, index) => {
      if (CANVAS_GRID.test(line)) return;
      const reason = GRADIENT_UTILITY.test(line) || INLINE_GRADIENT.test(line) || SVG_GRADIENT.test(line);
      if (reason) offenders.push(`${relative}:${index + 1}`);
    });
  }

  assert.deepEqual(offenders, [], `gradient usage must be replaced by a flat fill: ${offenders.slice(0, 20).join(', ')}`);
});
