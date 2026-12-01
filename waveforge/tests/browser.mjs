// tests/browser.mjs — shared browser setup for tests and tools (software WebGL in the container).
//   const b = await launch(); const page = await b.newPage(); ...
//   const { page, errors } = await openPage(b, url, { xr: true })   // xr: inject Meta's WebXR emulator (IWER, Quest 3)
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);

export async function launch() {
  return chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });
}

/** Path of the IWER (Immersive Web Emulation Runtime) browser build. */
export const IWER_PATH = require.resolve('iwer/build/iwer.min.js');

/**
 * Open a page and collect console errors. With { xr: true } a Quest 3 is emulated: window.__xrd is the IWER XRDevice
 * (headset at 1.6 m; __xrd.controllers.left/right have .position/.quaternion and gamepad buttons to drive).
 */
export async function openPage(browser, url, { xr = false, viewport = { width: 1280, height: 720 } } = {}) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  if (xr) {
    await page.addInitScript({ path: IWER_PATH });
    await page.addInitScript(() => {
      const d = new window.IWER.XRDevice(window.IWER.metaQuest3);
      d.installRuntime({ forceInstall: true });
      d.position.set(0, 1.6, 0);
      window.__xrd = d;
    });
  }
  await page.goto(url, { waitUntil: 'load' });
  return { page, errors };
}
