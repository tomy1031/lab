// js/core/gfx.js — 描画の段（影・後処理・草の量）を端末ごとに決める。値は起動時に 1 回決まり、重いときは loop が段を下げる。
// VR（Quest）は後処理を使わない軽い道、PC は HDR ＋ 後処理の道を通る。
export const GFX = {
  tier: 'low',
  shadow: 0,        // 近い影の絵の大きさ（0 = なし）
  shadowR: 46,      // 近い影の届く半径（m）
  shadowEvery: 1,   // 何フレームおきに影を描くか
  post: false,      // HDR ＋ 後処理
  ssao: false, rays: false, msaa: 0,
  grass: 1,         // 草の量の倍率
  shade: 512,       // 島全体の地形の影の絵の大きさ
  scale: 1,         // 描画解像度の倍率（後処理の道だけ）
  software: false,
};

const TIERS = {
  high: { shadow: 2048, shadowR: 52, post: true, ssao: true, rays: true, msaa: 4, grass: 4.2, shade: 800 },
  mid: { shadow: 1536, shadowR: 42, post: true, ssao: false, rays: true, msaa: 4, grass: 2.4, shade: 800 },
  low: { shadow: 0, post: false, ssao: false, rays: false, msaa: 0, grass: 1, shade: 400 },
  quest3: { shadow: 1024, shadowR: 24, shadowEvery: 2, post: false, ssao: false, rays: false, msaa: 0, grass: 1.3, shade: 512 },
  quest2: { shadow: 0, post: false, ssao: false, rays: false, msaa: 0, grass: 1, shade: 400 },
};

/** SwiftShader や llvmpipe のような、GPU を使わない描画かどうか */
function isSoftware(renderer) {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch { return false; }
}

/** 画面の細かさ（後処理の道は自分で倍率をかけるので、ここでは 1 倍） */
export function pixelRatio() { return Math.min(window.devicePixelRatio || 1, 2) * (GFX.post ? 1 : GFX.scale); }

export function decideGfx({ renderer, flags, params, settings }) {
  GFX.software = isSoftware(renderer);
  const ask = params.get('gfx');
  let tier;
  if (ask && TIERS[ask]) tier = ask;
  else if (flags.device === 'quest3') tier = 'quest3';
  else if (flags.device === 'quest2') tier = 'quest2';
  else {
    const q = settings.get('quality');
    tier = q === 'low' ? 'low' : q === 'mid' ? 'mid' : 'high';
    if (GFX.software) tier = 'low';
  }
  Object.assign(GFX, { shadowEvery: 1, shadowR: 46, scale: 1 }, TIERS[tier], { tier, asked: !!ask });
  if (GFX.software && !ask) { GFX.scale = 0.62; renderer.setPixelRatio(pixelRatio()); renderer.setSize(window.innerWidth, window.innerHeight); }   // GPU が無い環境では、粗くても動くことを先にする
  return GFX;
}
