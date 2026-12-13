/**
 * Stylesheet stub for Node test runs.
 *
 * Several SDKWork packages import their own `.css` beside a component. Node
 * cannot evaluate a stylesheet, and a test that only exercises an adapter's
 * logic does not need one. The loader replaces every `.css` import with an
 * empty module so a behaviour test can import the shared contract module graph
 * without a bundler.
 *
 * Usage: `register('./css-stub-loader.mjs', import.meta.url)` before the
 * dynamic import that reaches a component package.
 */
export async function load(url, context, nextLoad) {
  if (url.endsWith('.css')) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export default {};',
    };
  }
  return nextLoad(url, context);
}
