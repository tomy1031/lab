// tools/three-hook.mjs — lets Node resolve the bare "three" import to the vendored build (the page uses an import map)
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const three = pathToFileURL(path.join(root, 'js/vendor/three.module.min.js')).href;
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === 'three') return { url: three, format: 'module', shortCircuit: true };
    return next(spec, ctx);
  },
});
