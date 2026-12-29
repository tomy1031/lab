// みなもヨガ — service worker：一度 開けば、あとは ネットが なくても 動く（PWA）。
// このファイルは minamo-core/tools/build_apps.mjs が 書き出す。直すのは minamo-core/tools/sw.template.js。
//
// FILES: { ファイル: 中身の しるし（SHA-1 の はじめ 10 文字） }。中身が ひとつでも 変わると VERSION が 変わり、
// 新しい 版が 全部 そろってから 入れかわる。変わっていない ファイルは、前の 版や ほかの Minamo アプリの 分を つかい回す。

const VERSION = '60773d8aef45';
const PREFIX = 'minamo-yoga-';
const CACHE = PREFIX + VERSION;
const SCOPE = new URL('./', self.location.href).href;
const CORE = new URL('../minamo-core/', SCOPE).href;
const INDEX = new URL('index.html', SCOPE).href;
const HASH = {"index.html":"4f54a14d3b","manifest.webmanifest":"228f2972a7","manifest.en.webmanifest":"0c272a6809","img/apple-touch-icon.png":"1aa4a235be","img/icon-192.png":"6d9a6fc6a9","img/icon-512.png":"79e1b59d1b","img/icon-maskable-512.png":"ef7ac7c995","../minamo-core/CREDITS.txt":"215abbb0ac","../minamo-core/audio/music/birds.mp3":"1b277306eb","../minamo-core/audio/music/kalimba.mp3":"4799189aeb","../minamo-core/audio/music/lobby.mp3":"de6cd4208f","../minamo-core/audio/music/morning.mp3":"2c5bb70414","../minamo-core/audio/music/night.mp3":"c10cae27c9","../minamo-core/audio/music/stream.mp3":"31a6d54f36","../minamo-core/audio/music/summer-night.mp3":"e5e1d0578f","../minamo-core/audio/music/wind.mp3":"477bbf70a4","../minamo-core/audio/voice/en/a01.mp3":"84f2d084e7","../minamo-core/audio/voice/en/a02.mp3":"c0fa80226c","../minamo-core/audio/voice/en/a03.mp3":"1da01ae640","../minamo-core/audio/voice/en/a04.mp3":"2504b1bf96","../minamo-core/audio/voice/en/a05.mp3":"4e111c87eb","../minamo-core/audio/voice/en/a06.mp3":"38cdd49734","../minamo-core/audio/voice/en/a08.mp3":"e8ebb5294d","../minamo-core/audio/voice/en/a09.mp3":"c88600d58e","../minamo-core/audio/voice/en/a10.mp3":"fc8b3d066f","../minamo-core/audio/voice/en/a11.mp3":"c8c30349df","../minamo-core/audio/voice/en/a12.mp3":"cb836422e5","../minamo-core/audio/voice/en/a13.mp3":"b7abc0599d","../minamo-core/audio/voice/en/a14.mp3":"eba8a68d29","../minamo-core/audio/voice/en/a15.mp3":"ef95910aa7","../minamo-core/audio/voice/en/a16.mp3":"4bed437456","../minamo-core/audio/voice/en/a17.mp3":"1dc7b865a2","../minamo-core/audio/voice/en/a18.mp3":"4d97708b3a","../minamo-core/audio/voice/en/a19.mp3":"5e944f9742","../minamo-core/audio/voice/en/a20.mp3":"2e9cc656c1","../minamo-core/audio/voice/en/a21.mp3":"c29dd255c7","../minamo-core/audio/voice/en/b01.mp3":"fb67b71702","../minamo-core/audio/voice/en/b02.mp3":"ec602fe4ef","../minamo-core/audio/voice/en/b03.mp3":"a639e5ebf5","../minamo-core/audio/voice/en/b04.mp3":"51f13ee816","../minamo-core/audio/voice/en/b05.mp3":"37c5a4753e","../minamo-core/audio/voice/en/b06.mp3":"a3c9e8ee6b","../minamo-core/audio/voice/en/b07.mp3":"7836832465","../minamo-core/audio/voice/en/b08.mp3":"cea46b52f1","../minamo-core/audio/voice/en/b09.mp3":"f8a07306b0","../minamo-core/audio/voice/en/b10.mp3":"b75430a039","../minamo-core/audio/voice/en/b11.mp3":"73069fb127","../minamo-core/audio/voice/en/b12.mp3":"df71c9c583","../minamo-core/audio/voice/en/b13.mp3":"1f992fd8d2","../minamo-core/audio/voice/en/b14.mp3":"9a23651b2f","../minamo-core/audio/voice/en/b15.mp3":"491874cc64","../minamo-core/audio/voice/en/b16.mp3":"d203b96df6","../minamo-core/audio/voice/en/b17.mp3":"6e19c2f6d2","../minamo-core/audio/voice/en/b18.mp3":"2b112e50e6","../minamo-core/audio/voice/en/b19.mp3":"af068bebc0","../minamo-core/audio/voice/en/b20.mp3":"9a5e5194a2","../minamo-core/audio/voice/en/b21.mp3":"4857667dd0","../minamo-core/audio/voice/en/b22.mp3":"3f2eea8b6a","../minamo-core/audio/voice/en/b23.mp3":"9b4ac4ff28","../minamo-core/audio/voice/en/b24.mp3":"d37239d2d2","../minamo-core/audio/voice/en/b25.mp3":"e9315f46cb","../minamo-core/audio/voice/en/b26.mp3":"ee835b6b4d","../minamo-core/audio/voice/en/b27.mp3":"065cd3a65c","../minamo-core/audio/voice/en/b28.mp3":"d1c49d4e5e","../minamo-core/audio/voice/en/c01.mp3":"5ef744f178","../minamo-core/audio/voice/en/c02.mp3":"9bea5da773","../minamo-core/audio/voice/en/c03.mp3":"f06122f15d","../minamo-core/audio/voice/en/c04.mp3":"b58b939858","../minamo-core/audio/voice/en/c05.mp3":"91efd6e6e5","../minamo-core/audio/voice/en/c06.mp3":"30e51f9402","../minamo-core/audio/voice/en/c07.mp3":"9cb82a5407","../minamo-core/audio/voice/en/c08.mp3":"b80f704c42","../minamo-core/audio/voice/en/c09.mp3":"d2ff57ed4c","../minamo-core/audio/voice/en/c10.mp3":"591c170d66","../minamo-core/audio/voice/en/c11.mp3":"3a9c249f32","../minamo-core/audio/voice/en/c12.mp3":"e036848924","../minamo-core/audio/voice/en/c13.mp3":"60d0cc93fb","../minamo-core/audio/voice/en/c14.mp3":"c21f522a52","../minamo-core/audio/voice/en/c15.mp3":"010870f9ba","../minamo-core/audio/voice/en/c16.mp3":"e709625122","../minamo-core/audio/voice/en/c17.mp3":"fbd1890de4","../minamo-core/audio/voice/en/c18.mp3":"568b83749d","../minamo-core/audio/voice/en/c19.mp3":"8655a53977","../minamo-core/audio/voice/en/c20.mp3":"e2f1c16700","../minamo-core/audio/voice/en/c21.mp3":"e0c7c7d2bc","../minamo-core/audio/voice/en/c22.mp3":"60bc6b96e0","../minamo-core/audio/voice/en/c23.mp3":"36b82a83dd","../minamo-core/audio/voice/en/c24.mp3":"29ed44a381","../minamo-core/audio/voice/en/c25.mp3":"091c208e9c","../minamo-core/audio/voice/en/center.mp3":"dc07e7005e","../minamo-core/audio/voice/en/d00.mp3":"de76df8e62","../minamo-core/audio/voice/en/d02.mp3":"4d229914d0","../minamo-core/audio/voice/en/d03.mp3":"b8532e88f8","../minamo-core/audio/voice/en/d04.mp3":"9cbc259445","../minamo-core/audio/voice/en/d05.mp3":"acb2c112be","../minamo-core/audio/voice/en/d06.mp3":"e14233202b","../minamo-core/audio/voice/en/e01.mp3":"39428f751a","../minamo-core/audio/voice/en/e02.mp3":"8f2fb720e6","../minamo-core/audio/voice/en/e03.mp3":"d40b3c77e4","../minamo-core/audio/voice/en/f01.mp3":"5e3328b050","../minamo-core/audio/voice/en/g01.mp3":"766828fb7d","../minamo-core/audio/voice/en/good.mp3":"3648097c74","../minamo-core/audio/voice/en/h01.mp3":"2f5ea123cf","../minamo-core/audio/voice/en/in1.mp3":"453adde677","../minamo-core/audio/voice/en/in2.mp3":"90cc151325","../minamo-core/audio/voice/en/k1.mp3":"f7d9ba44b3","../minamo-core/audio/voice/en/k2.mp3":"c848117e93","../minamo-core/audio/voice/en/k3.mp3":"030575c67f","../minamo-core/audio/voice/en/k4.mp3":"338ecde178","../minamo-core/audio/voice/en/k5.mp3":"e1653252d9","../minamo-core/audio/voice/en/k6.mp3":"8b7ed05d5c","../minamo-core/audio/voice/en/keep.mp3":"542e45cf64","../minamo-core/audio/voice/en/l01.mp3":"906ef131dd","../minamo-core/audio/voice/en/l02.mp3":"aced08a831","../minamo-core/audio/voice/en/l03.mp3":"72c8e232bc","../minamo-core/audio/voice/en/l04.mp3":"8841e763fe","../minamo-core/audio/voice/en/l05.mp3":"168643d0a4","../minamo-core/audio/voice/en/l06.mp3":"132b9d39ff","../minamo-core/audio/voice/en/last.mp3":"76d23ded4a","../minamo-core/audio/voice/en/m01.mp3":"6286d7ae07","../minamo-core/audio/voice/en/m02.mp3":"4a50d840c1","../minamo-core/audio/voice/en/m03.mp3":"16e042d710","../minamo-core/audio/voice/en/m04.mp3":"a1969b5f56","../minamo-core/audio/voice/en/nopain.mp3":"b6dd25b610","../minamo-core/audio/voice/en/out1.mp3":"fdd84080fc","../minamo-core/audio/voice/en/out2.mp3":"e2b6117556","../minamo-core/audio/voice/en/pause.mp3":"8568a8a98d","../minamo-core/audio/voice/en/prep.mp3":"69c9a22f8d","../minamo-core/audio/voice/en/setup.mp3":"ea1c106016","../minamo-core/audio/voice/en/soften.mp3":"b202cafcb0","../minamo-core/audio/voice/en/t01.mp3":"178b82f74e","../minamo-core/audio/voice/en/t02.mp3":"69585c4bc8","../minamo-core/audio/voice/en/t03.mp3":"28d6700aad","../minamo-core/audio/voice/en/t04.mp3":"442b063654","../minamo-core/audio/voice/en/t05.mp3":"fbbb941f77","../minamo-core/audio/voice/en/t06.mp3":"47961ce448","../minamo-core/audio/voice/en/t07.mp3":"263578690c","../minamo-core/audio/voice/en/welcome.mp3":"77d13d04b5","../minamo-core/audio/voice/index.json":"80c6b7d329","../minamo-core/audio/voice/ja/a01.mp3":"cf7b036777","../minamo-core/audio/voice/ja/a02.mp3":"2064e8ad73","../minamo-core/audio/voice/ja/a03.mp3":"05a2b217ef","../minamo-core/audio/voice/ja/a04.mp3":"c6fd9b7c0e","../minamo-core/audio/voice/ja/a05.mp3":"41b2b4cb0b","../minamo-core/audio/voice/ja/a06.mp3":"cfb9c0568f","../minamo-core/audio/voice/ja/a08.mp3":"c175ab4433","../minamo-core/audio/voice/ja/a09.mp3":"d11f5dfd1b","../minamo-core/audio/voice/ja/a10.mp3":"083e2092c5","../minamo-core/audio/voice/ja/a11.mp3":"851b583ca1","../minamo-core/audio/voice/ja/a12.mp3":"579df6a875","../minamo-core/audio/voice/ja/a13.mp3":"a7e7ac4593","../minamo-core/audio/voice/ja/a14.mp3":"91d046bf92","../minamo-core/audio/voice/ja/a15.mp3":"2c0bf96472","../minamo-core/audio/voice/ja/a16.mp3":"a5c7fb15cc","../minamo-core/audio/voice/ja/a17.mp3":"092e4fedd1","../minamo-core/audio/voice/ja/a18.mp3":"a0e0be78d8","../minamo-core/audio/voice/ja/a19.mp3":"65b11b72eb","../minamo-core/audio/voice/ja/a20.mp3":"a386711573","../minamo-core/audio/voice/ja/a21.mp3":"5a631e695a","../minamo-core/audio/voice/ja/b01.mp3":"e16c9aff22","../minamo-core/audio/voice/ja/b02.mp3":"c5e1b5e3dc","../minamo-core/audio/voice/ja/b03.mp3":"eca7589436","../minamo-core/audio/voice/ja/b04.mp3":"4cb65d9af1","../minamo-core/audio/voice/ja/b05.mp3":"b22896a890","../minamo-core/audio/voice/ja/b06.mp3":"1a9699d7ac","../minamo-core/audio/voice/ja/b07.mp3":"6f1783c682","../minamo-core/audio/voice/ja/b08.mp3":"84675a4448","../minamo-core/audio/voice/ja/b09.mp3":"252b554b49","../minamo-core/audio/voice/ja/b10.mp3":"139760a46f","../minamo-core/audio/voice/ja/b11.mp3":"deb8af7657","../minamo-core/audio/voice/ja/b12.mp3":"a614047bf1","../minamo-core/audio/voice/ja/b13.mp3":"076f26885e","../minamo-core/audio/voice/ja/b14.mp3":"9777c07ce8","../minamo-core/audio/voice/ja/b15.mp3":"10e1051591","../minamo-core/audio/voice/ja/b16.mp3":"43cc46f145","../minamo-core/audio/voice/ja/b17.mp3":"5976667157","../minamo-core/audio/voice/ja/b18.mp3":"4dc7849813","../minamo-core/audio/voice/ja/b19.mp3":"29e8d6bdc2","../minamo-core/audio/voice/ja/b20.mp3":"ed5ae39166","../minamo-core/audio/voice/ja/b21.mp3":"3d65ccb125","../minamo-core/audio/voice/ja/b22.mp3":"25f2d22ca4","../minamo-core/audio/voice/ja/b23.mp3":"d44bc920f5","../minamo-core/audio/voice/ja/b24.mp3":"fd27fa6fcf","../minamo-core/audio/voice/ja/b25.mp3":"cdb9b73a01","../minamo-core/audio/voice/ja/b26.mp3":"aad6d15c9f","../minamo-core/audio/voice/ja/b27.mp3":"cec34f0d99","../minamo-core/audio/voice/ja/b28.mp3":"a9ada48b6c","../minamo-core/audio/voice/ja/c01.mp3":"0e9e9ad546","../minamo-core/audio/voice/ja/c02.mp3":"02d502b4b8","../minamo-core/audio/voice/ja/c03.mp3":"321b3b0bc9","../minamo-core/audio/voice/ja/c04.mp3":"412f42e02e","../minamo-core/audio/voice/ja/c05.mp3":"d3f15f6d23","../minamo-core/audio/voice/ja/c06.mp3":"fb32762c19","../minamo-core/audio/voice/ja/c07.mp3":"bfd4130267","../minamo-core/audio/voice/ja/c08.mp3":"d1c5fe548a","../minamo-core/audio/voice/ja/c09.mp3":"5c63eff05e","../minamo-core/audio/voice/ja/c10.mp3":"9a70e29158","../minamo-core/audio/voice/ja/c11.mp3":"81410cf8c7","../minamo-core/audio/voice/ja/c12.mp3":"7b54029bba","../minamo-core/audio/voice/ja/c13.mp3":"034c8d4a85","../minamo-core/audio/voice/ja/c14.mp3":"f9673ea7a2","../minamo-core/audio/voice/ja/c15.mp3":"d2e3cb049f","../minamo-core/audio/voice/ja/c16.mp3":"d5af51b3af","../minamo-core/audio/voice/ja/c17.mp3":"8cefcfe238","../minamo-core/audio/voice/ja/c18.mp3":"f1b6661bd9","../minamo-core/audio/voice/ja/c19.mp3":"b9d9247d65","../minamo-core/audio/voice/ja/c20.mp3":"4873d52b92","../minamo-core/audio/voice/ja/c21.mp3":"2910387371","../minamo-core/audio/voice/ja/c22.mp3":"8634b44d58","../minamo-core/audio/voice/ja/c23.mp3":"cb1b50806e","../minamo-core/audio/voice/ja/c24.mp3":"1a297f2d97","../minamo-core/audio/voice/ja/c25.mp3":"f5057c6064","../minamo-core/audio/voice/ja/center.mp3":"cff15a3062","../minamo-core/audio/voice/ja/d00.mp3":"855ee6689b","../minamo-core/audio/voice/ja/d02.mp3":"8bda506c7c","../minamo-core/audio/voice/ja/d03.mp3":"2726cb487a","../minamo-core/audio/voice/ja/d04.mp3":"af44d65169","../minamo-core/audio/voice/ja/d05.mp3":"85f17af2b3","../minamo-core/audio/voice/ja/d06.mp3":"9460fae28c","../minamo-core/audio/voice/ja/e01.mp3":"89174a15d0","../minamo-core/audio/voice/ja/e02.mp3":"c1ea812373","../minamo-core/audio/voice/ja/e03.mp3":"8216a4e8a7","../minamo-core/audio/voice/ja/f01.mp3":"caaf5af932","../minamo-core/audio/voice/ja/g01.mp3":"1eb212afbb","../minamo-core/audio/voice/ja/good.mp3":"89426c7f25","../minamo-core/audio/voice/ja/h01.mp3":"45659cf052","../minamo-core/audio/voice/ja/in1.mp3":"6ec16fa04e","../minamo-core/audio/voice/ja/in2.mp3":"53188a2c8c","../minamo-core/audio/voice/ja/k1.mp3":"22c45dc7e9","../minamo-core/audio/voice/ja/k2.mp3":"5c181f0545","../minamo-core/audio/voice/ja/k3.mp3":"ceb70f28df","../minamo-core/audio/voice/ja/k4.mp3":"1a99a50885","../minamo-core/audio/voice/ja/k5.mp3":"65a0a9ff86","../minamo-core/audio/voice/ja/k6.mp3":"d799d0fa0a","../minamo-core/audio/voice/ja/keep.mp3":"46b7e78672","../minamo-core/audio/voice/ja/l01.mp3":"80b2f080e7","../minamo-core/audio/voice/ja/l02.mp3":"225f6674ad","../minamo-core/audio/voice/ja/l03.mp3":"85309d5c10","../minamo-core/audio/voice/ja/l04.mp3":"6f6b672750","../minamo-core/audio/voice/ja/l05.mp3":"1adbbbc9bc","../minamo-core/audio/voice/ja/l06.mp3":"c0e9f45a5b","../minamo-core/audio/voice/ja/last.mp3":"2aa05cb6de","../minamo-core/audio/voice/ja/m01.mp3":"ecef0d7e94","../minamo-core/audio/voice/ja/m02.mp3":"d601d6ad2a","../minamo-core/audio/voice/ja/m03.mp3":"9a2aa11d5c","../minamo-core/audio/voice/ja/m04.mp3":"9195291a3e","../minamo-core/audio/voice/ja/nopain.mp3":"46d4e1badb","../minamo-core/audio/voice/ja/out1.mp3":"fe41e2f5b5","../minamo-core/audio/voice/ja/out2.mp3":"30e495cadf","../minamo-core/audio/voice/ja/pause.mp3":"c18d0930d8","../minamo-core/audio/voice/ja/prep.mp3":"138e6fe3e1","../minamo-core/audio/voice/ja/setup.mp3":"2604d7da79","../minamo-core/audio/voice/ja/soften.mp3":"3c1f9d8f1b","../minamo-core/audio/voice/ja/t01.mp3":"36faf04642","../minamo-core/audio/voice/ja/t02.mp3":"0edb2c5db1","../minamo-core/audio/voice/ja/t03.mp3":"2d0cb514ad","../minamo-core/audio/voice/ja/t04.mp3":"22fa48806f","../minamo-core/audio/voice/ja/t05.mp3":"f6bdab6607","../minamo-core/audio/voice/ja/t06.mp3":"1b455634f3","../minamo-core/audio/voice/ja/t07.mp3":"6d378e5cdd","../minamo-core/audio/voice/ja/welcome.mp3":"707753e763","../minamo-core/img/maru-400.woff2":"a9951e446c","../minamo-core/img/maru-500.woff2":"3e0cbaeaaa","../minamo-core/js/audio.js":"78731ebe2e","../minamo-core/js/data/blocks.js":"e5661a9bfe","../minamo-core/js/data/calm.js":"91ec74f97e","../minamo-core/js/data/kit.js":"f799a4cb49","../minamo-core/js/data/lines.js":"3e9a469e4d","../minamo-core/js/data/lines_calm.js":"93c440f5cc","../minamo-core/js/data/lines_pilates.js":"606015f590","../minamo-core/js/data/lines_qigong.js":"a9ac2934ac","../minamo-core/js/data/lines_taichi.js":"23dc2f782c","../minamo-core/js/data/mirror.js":"d7c3289eee","../minamo-core/js/data/pilates.js":"fc313ef212","../minamo-core/js/data/poses.js":"d349a3989b","../minamo-core/js/data/poses_pilates.js":"320fbbdcf9","../minamo-core/js/data/poses_qigong.js":"2411643f16","../minamo-core/js/data/poses_taichi.js":"abe37f3e01","../minamo-core/js/data/programs.js":"ce1cc706fd","../minamo-core/js/data/qigong.js":"4bebed10ca","../minamo-core/js/data/taichi.js":"9f8a0afd73","../minamo-core/js/guide.js":"31a1306eb0","../minamo-core/js/i18n.js":"7176775493","../minamo-core/js/main.js":"4079066f6b","../minamo-core/js/places.js":"8051be2fb9","../minamo-core/js/places/grove.js":"9824d3ab64","../minamo-core/js/places/peak.js":"e5079568c3","../minamo-core/js/places/sea.js":"31d6b5110f","../minamo-core/js/places/stars.js":"74afdbde56","../minamo-core/js/pwa.js":"9c335086dd","../minamo-core/js/rig.js":"1180da1a13","../minamo-core/js/session.js":"1a1c4d5f8d","../minamo-core/js/teacher.js":"adead6e1be","../minamo-core/js/ui.js":"0814943a39","../minamo-core/js/vendor/jsm/loaders/GLTFLoader.js":"9693817117","../minamo-core/js/vendor/jsm/utils/BufferGeometryUtils.js":"c31175bf8a","../minamo-core/js/vendor/jsm/utils/SkeletonUtils.js":"a4c7861cc8","../minamo-core/js/vendor/three-vrm/three-vrm.module.js":"7184ddc45b","../minamo-core/js/vendor/three/three.core.js":"69f5f43481","../minamo-core/js/vendor/three/three.module.min.js":"e0061074b3","../minamo-core/js/world.js":"0120925382","../minamo-core/models/haru.vrm":"90deb00eba"};
const FILES = Object.keys(HASH);
const URLS = FILES.map((f) => new URL(f, SCOPE).href);
const PRECACHED = new Set(URLS);
const PARALLEL = 6;

// Only complete, same-origin, 200 responses are stored: no errors, no partial (206), no opaque ones.
const cacheable = (res) => !!res && res.status === 200 && res.type === 'basic' && !res.redirected;

// Cache key of a request: no query string, no fragment; the folder URL is index.html.
function keyFor(url) {
  const u = new URL(url);
  u.search = '';
  u.hash = '';
  return u.href === SCOPE ? INDEX : u.href;
}

// What is really in the cache, compared with FILES.
async function status() {
  const cache = await caches.open(CACHE);
  const have = new Set((await cache.keys()).map((r) => r.url));
  const missing = FILES.filter((f, i) => !have.has(URLS[i]));
  return { done: FILES.length - missing.length, total: FILES.length, missing };
}

let silent = false; // an update installing behind a working version does not report its progress
async function broadcast(msg) {
  if (silent) return;
  try {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) if (c.url.startsWith(SCOPE)) c.postMessage({ type: 'my-offline', version: VERSION, ...msg });
  } catch (_) { /* nobody to tell */ }
}
const report = (st) => broadcast({ state: st.missing.length ? 'error' : 'ready', done: st.done, total: st.total, missing: st.missing });

async function pool(items, job) {
  const queue = items.slice();
  const worker = async () => { while (queue.length) await job(queue.shift()); };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, queue.length) }, worker));
}

// Download the files of FILES that are not in the cache yet. Each file is stored as soon as it arrives, so
// an interrupted download continues where it stopped. Resolves with the status afterwards; never rejects.
let filling = null;
function fill() {
  if (!filling) filling = doFill().finally(() => { filling = null; });
  return filling;
}
async function doFill() {
  let st = await status();
  if (!st.missing.length) return st;
  const cache = await caches.open(CACHE);
  let done = st.done;
  await broadcast({ state: 'caching', done, total: st.total });
  await pool(st.missing, async (file) => {
    try {
      const url = new URL(file, SCOPE).href;
      let res = await reuse(url, HASH[file]);
      if (!res) {
        res = await fetch(url, { cache: 'reload', credentials: 'same-origin' });
        if (!cacheable(res)) throw new Error(`${file}: HTTP ${res.status}`);
        // right after a release a server may still answer with the previous file: try again on the next visit
        if ((await digest(res.clone())) !== HASH[file]) throw new Error(`${file}: not the version of this release yet`);
      }
      await cache.put(url, res);
      done++;
      await broadcast({ state: 'caching', done, total: st.total });
    } catch (e) {
      console.warn('[minamo sw] not cached:', file, e && e.message);
    }
  });
  return status();
}

const digest = async (res) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', await res.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 10);
// The same file (same content) from an earlier version or from another Minamo app, so it is not downloaded twice.
async function reuse(url, want) {
  for (const name of await caches.keys()) {
    if (name === CACHE || !name.startsWith('minamo-')) continue;
    const old = await (await caches.open(name)).match(url);
    if (old && (await digest(old.clone())) === want) return old;
  }
  return null;
}
function conditional(old) {
  const headers = {};
  const etag = old.headers.get('etag');
  const modified = old.headers.get('last-modified');
  if (etag) headers['If-None-Match'] = etag;
  if (modified) headers['If-Modified-Since'] = modified;
  return headers;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const previous = !!self.registration.active;
    silent = previous;
    const st = await fill();
    // First install: a partly filled cache is better than none (the missing files are fetched again later
    // and the status says 'error', not 'ready'). Update: never replace a working version with an
    // incomplete one; the install fails and is tried again on the next visit, keeping what it downloaded.
    if (st.missing.length && previous) throw new Error(`precache incomplete (${st.missing.join(', ')}); keeping the previous version`);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // the previous version's files stay until the page is opened again: a lesson that is running still needs them
    await self.clients.claim();
    silent = false;
    await report(await status());
  })());
});

self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'my-status') return;
  // fetches whatever is missing first (reporting progress), then tells the truth about the cache
  event.waitUntil(fill().then(report));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (!url.href.startsWith(SCOPE) && !url.href.startsWith(CORE)) return;
  if (keyFor(url) === self.location.href) return; // this script itself
  event.respondWith(respond(event, req, url));
});

async function respond(event, req, url) {
  const key = keyFor(url);
  const cache = await caches.open(CACHE);
  const hit = await cache.match(key);

  // Opening the page online: fetch whatever is still missing (a new release arrives as a new sw.js)
  if (req.mode === 'navigate' && key === INDEX && hit) event.waitUntil((self.navigator.onLine === false ? status() : fill()).then(async (st) => { if (!st.missing.length) await sweep(); await report(st); }));

  if (!hit) {
    const old = await earlier(key);
    if (old) return old;
  }
  if (hit) {
    // a file outside FILES that was cached on the way: refresh it on its own
    if (!PRECACHED.has(key)) event.waitUntil(refreshOne(cache, key, hit).catch(() => {}));
    return hit;
  }
  try {
    const res = await fetch(req);
    if (cacheable(res)) event.waitUntil(cache.put(key, res.clone()).catch(() => {}));
    return res;
  } catch (_) {
    return Response.error();
  }
}

// A file of an earlier version, for a page that was opened before this version took over
async function earlier(key) {
  for (const name of await caches.keys()) {
    if (name === CACHE || !name.startsWith(PREFIX)) continue;
    const old = await (await caches.open(name)).match(key);
    if (old) return old;
  }
  return null;
}
async function sweep() {
  for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
}

async function refreshOne(cache, key, old) {
  const res = await fetch(key, { cache: 'no-store', credentials: 'same-origin', headers: conditional(old) });
  if (cacheable(res)) await cache.put(key, res);
}
