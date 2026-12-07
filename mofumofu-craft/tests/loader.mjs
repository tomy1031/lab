// tests/loader.mjs — Resolves bare 'three' imports to the vendored three.module.min.js in Node tests.
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const threeUrl = pathToFileURL(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../js/vendor/three.module.min.js'),
).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') return { url: threeUrl, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
