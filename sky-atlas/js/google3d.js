// js/google3d.js — Google's Photorealistic 3D Tiles (the same 3D cities and mountains as Google Earth), shown
// while you are online, in place of the open-data terrain. Uses 3d-tiles-renderer (NASA-AMMOS).
//
// Cost: Google bills (and the player's quota counts) only the ROOT tileset request. One root request opens a
// session that serves every tile for about 3 hours. So this file makes at most ONE root request per page load:
// the renderer is created the first time you start flying, then kept and only moved when you change place.
// It never retries the root request by itself (no token refresh): an error or an expired session falls back
// to the open-data map, and reloading the page is what opens a new session.
//
// Rules from Google (Map Tiles API policies): nothing is pre-fetched, stored or cached by the game (the service
// worker only handles this site's own files), and the attribution (Google Maps + the data providers of the
// tiles on screen, sorted by how often they appear) is shown at the bottom of the view.
//
// The API key is typed in by the player and kept only in this browser (localStorage). It is never in the code.
import * as THREE from 'three';
import { TilesRenderer, GoogleCloudAuthPlugin, GLTFExtensionsPlugin, DRACOLoader, Scheduler } from './vendor/tiles3d.module.min.js';

const ROOT_URL = 'https://tile.googleapis.com/v1/3dtiles/root.json';
const HOST = 'tile.googleapis.com';
const KEY_STORE = 'sky-atlas:google-key';
const COUNT_STORE = 'sky-atlas:google-roots';
const D2R = Math.PI / 180;
const DOWN = new THREE.Vector3(0, -1, 0);
// how fine the tiles are drawn (screen-space error in pixels: bigger = coarser, lighter)
const ERROR_TARGET = { low: 20, normal: 12, high: 8 };
// memory for tiles, MB [keep, at most]: finer detail needs more tiles at once (a full cache stops refining)
const CACHE_MB = { low: [150, 250], normal: [200, 350], high: [300, 450] };
// no tile at all after this long, with only failures: give up and use the open-data map
const GIVE_UP_S = 25;
const SIZE = new THREE.Vector2();

// ---- console log (for checking on a PC or the Quest's remote console); the key is never printed whole ----
const TAG = '[Google3D]';
export const glog = (...a) => console.log(TAG, ...a);
export const gwarn = (...a) => console.warn(TAG, ...a);
const mask = (u) => String(u).replace(/([?&]key=)[^&]*/g, (m, p) => p + '…' + m.slice(-4)).replace(/([?&]session=)[^&]{6}[^&]*/g, '$1…');

// ---- the key (this browser only) ----
export const googleKey = {
  get() { try { return localStorage.getItem(KEY_STORE) || ''; } catch { return ''; } },
  set(k) { try { localStorage.setItem(KEY_STORE, k); } catch { /* private mode */ } },
  clear() { try { localStorage.removeItem(KEY_STORE); } catch { /* ignore */ } },
};
export const looksLikeKey = (k) => /^[A-Za-z0-9_-]{30,60}$/.test(k);

// ---- root requests made from this browser today (Google's daily quotas reset at midnight Pacific time) ----
const quotaDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
export function rootsToday() {
  try { const c = JSON.parse(localStorage.getItem(COUNT_STORE) || '{}'); return c.day === quotaDay() ? c.n || 0 : 0; } catch { return 0; }
}
function countRoot() {
  try { localStorage.setItem(COUNT_STORE, JSON.stringify({ day: quotaDay(), n: rootsToday() + 1 })); } catch { /* ignore */ }
}

// the session token is in the content URIs of the root tileset
function findSession(tile) {
  if (!tile) return null;
  const uri = tile.content && (tile.content.uri || tile.content.url);
  if (uri && uri.includes('session=')) return new URLSearchParams(uri.split('?')[1]).get('session');
  for (const c of tile.children || []) { const s = findSession(c); if (s) return s; }
  return null;
}

function rootError(status, msg) {
  if (status === 429) return '今日の Google 3D の上限に達しました（Google Cloud の割り当て）。Google の日付が変わると（カンボジア時間の午後 2〜3 時ごろ）また使えます';
  if (status === 400) return 'Google のキーが正しくないようです。キーを確かめてください';
  if (status === 401 || status === 403) {
    if (/referer|referrer/i.test(msg)) return 'このキーはこのページからは使えません（キーのウェブサイトの制限を確かめてください）';
    if (/billing/i.test(msg)) return 'Google Cloud の支払い設定が有効になっていないようです';
    if (/not been used|disabled|not enabled/i.test(msg)) return 'Map Tiles API が有効になっていないようです';
    return 'このキーでは Google 3D を使えません（API の有効化・キーの制限を確かめてください）';
  }
  return `Google 3D を読み込めませんでした（${status}）`;
}

export class Google3D {
  constructor({ scene, camera, renderer, onChange = () => {} }) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.onChange = onChange;
    this.state = 'off'; // off | loading | ok | error | expired
    this.error = '';
    this.tiles = null;
    this.plugin = null;
    this.lat = 0; this.lon = 0;
    this.shift = 0; // metres the tiles are lowered so they meet the elevation data (geoid / ellipsoid gap)
    this.samples = [];
    this.hit = null; // the surface right under you: { x, z, y }
    this.tHit = 0; this.tSample = 0;
    this.quality = 'normal';
    this.rc = new THREE.Raycaster();
    this.rc.firstHitOnly = true;
    this.creditText = '';
    this.tCredit = -Infinity;
    this.loaded = 0; // tiles (3D models) that arrived
    this.failed = 0; // tiles that failed to load or decode
    this.lastFail = '';
    this.t0 = 0;
  }

  // drawing (or about to): the open-data map stays until the first tile has arrived
  get active() { return !!this.tiles && (this.state === 'loading' || this.state === 'ok'); }
  get showing() { return !!this.tiles && this.state === 'ok'; }

  setState(st, err = '') {
    if (this.state === st && this.error === err) return;
    glog(`state: ${this.state} → ${st}`, err || '', `(tiles loaded ${this.loaded}, failed ${this.failed})`);
    this.state = st;
    this.error = err;
    if (this.tiles) this.tiles.group.visible = st === 'ok';
    this.onChange(st, err);
  }

  // start once per page (this is what makes the one root request). Returns false if it can't start.
  start(key) {
    if (this.tiles) return this.active;
    if (!key) { glog('start: no key'); return false; }
    glog(`start: key …${key.slice(-4)} (${key.length} chars), quality ${this.quality}, errorTarget ${ERROR_TARGET[this.quality] || ERROR_TARGET.normal}, place ${this.lat.toFixed(5)}, ${this.lon.toFixed(5)}`);
    this.nReq = 0;
    const tiles = new TilesRenderer(ROOT_URL);
    const plugin = new GoogleCloudAuthPlugin({ apiToken: key, autoRefreshToken: false });
    this.wrapFetch(plugin.auth, key);
    tiles.registerPlugin(plugin);
    const draco = new DRACOLoader().setDecoderPath(new URL('./vendor/draco/', import.meta.url).href);
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
    tiles.errorTarget = ERROR_TARGET[this.quality] || ERROR_TARGET.normal;
    this.tiles = tiles;
    this.applyQuality();
    tiles.downloadQueue.maxJobsPerOrigin = 10;
    tiles.addEventListener('load-model', (e) => {
      this.loaded++;
      if (this.loaded <= 3 || this.loaded % 100 === 0) glog(`tile model loaded #${this.loaded}`, mask(e.url || (e.tile && e.tile.content && e.tile.content.uri) || ''));
      if (this.state === 'loading') this.setState('ok');
    });
    tiles.addEventListener('load-error', (e) => {
      this.failed++;
      const m = (e.error && (e.error.message || String(e.error))) || '';
      this.lastFail = m.slice(0, 80);
      gwarn(`load error #${this.failed}`, mask(e.url || ''), e.error);
      // the root itself failed for a reason wrapFetch didn't see (e.g. its JSON)
      if (!e.tile && this.state === 'loading') this.setState('error', `Google 3D を始められませんでした（${this.lastFail || 'root'}）`);
    });
    tiles.setCamera(this.camera);
    tiles.group.name = 'google-3d-tiles';
    tiles.group.matrixAutoUpdate = false;
    tiles.group.visible = false;
    this.scene.add(tiles.group);
    this.tiles = tiles;
    this.plugin = plugin;
    this.draco = draco;
    this.place();
    this.t0 = performance.now();
    this.setState('loading');
    return true;
  }

  // every request goes through here: adds the key and the session, notices errors, counts the root request.
  // (Replaces the plugin's own fetch so a failed root request is never retried and its error can be shown.)
  wrapFetch(auth, key) {
    auth.fetch = async (url, options) => {
      const u = new URL(url);
      const google = u.host === HOST;
      const isRoot = google && auth.sessionToken === null;
      if (google) {
        u.searchParams.set('key', key);
        if (auth.sessionToken) u.searchParams.set('session', auth.sessionToken);
      }
      if (isRoot) { countRoot(); glog(`ROOT request (counts toward the daily quota; today ${rootsToday()})`, mask(u)); }
      const n = ++this.nReq;
      const t0 = performance.now();
      let res;
      try {
        res = await fetch(u, options);
        if (isRoot || n <= 5 || !res.ok) glog(`request #${n} ${res.status} ${res.headers.get('content-type') || ''} ${Math.round(performance.now() - t0)} ms`, mask(u));
      } catch (e) {
        gwarn(`request #${n} network error`, mask(u), e);
        if (isRoot) this.setState('error', 'Google 3D につながりませんでした（ネットを確かめてください）');
        throw e;
      }
      if (google && !res.ok) {
        let msg = '';
        try { const j = await res.clone().json(); msg = (j && j.error && j.error.message) || ''; } catch { /* not json */ }
        gwarn(`request #${n} refused ${res.status}:`, msg);
        if (isRoot) this.setState('error', rootError(res.status, msg));
        else if (res.status === 400 || res.status === 401 || res.status === 403) {
          this.setState('expired', 'Google 3D の時間（約 3 時間）が終わりました。ページを読み込み直すと、また使えます（1 回分）');
        }
        throw new Error(`Google 3D Tiles: ${res.status}`);
      }
      if (isRoot) {
        const json = await res.json();
        auth.sessionToken = findSession(json.root);
        glog(`root ok: session ${auth.sessionToken ? 'found' : 'NOT FOUND'}, root children ${(json.root && json.root.children || []).length}`);
        return json;
      }
      return res;
    };
  }

  // in VR the page's requestAnimationFrame stops, so the tile queues must run on the XR session's frames
  static setXRSession(session) { Scheduler.setXRSession(session || null); }

  // centre the tiles on a place: the game's frame is x = east, y = up, z = south, in metres from (lat, lon)
  setPlace(lat, lon) {
    this.lat = lat; this.lon = lon;
    if (this.tiles) glog(`place: ${lat.toFixed(5)}, ${lon.toFixed(5)}`);
    this.shift = 0;
    this.samples = [];
    this.hit = null;
    this.place();
  }
  place() {
    if (!this.tiles) return;
    const enu = this.tiles.ellipsoid.getEastNorthUpFrame(this.lat * D2R, this.lon * D2R, 0, new THREE.Matrix4());
    const m = new THREE.Matrix4().makeTranslation(0, -this.shift, 0)
      .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)) // (east, north, up) → (x, y = up, z = south)
      .multiply(enu.invert());
    const g = this.tiles.group;
    g.matrix.copy(m);
    g.matrix.decompose(g.position, g.quaternion, g.scale);
    g.updateMatrixWorld(true);
  }

  setQuality(q) {
    this.quality = q;
    this.applyQuality();
  }
  applyQuality() {
    if (!this.tiles) return;
    const q = ERROR_TARGET[this.quality] ? this.quality : 'normal';
    this.tiles.errorTarget = ERROR_TARGET[q];
    // a headset has little memory: the cache grows with the detail, within limits
    this.tiles.lruCache.minBytesSize = CACHE_MB[q][0] * 2 ** 20;
    this.tiles.lruCache.maxBytesSize = CACHE_MB[q][1] * 2 ** 20;
  }

  // the height of the tiles' surface under a point (null where nothing is loaded yet)
  surfaceAt(x, z, top) {
    if (!this.showing) return null;
    this.rc.set(new THREE.Vector3(x, top, z), DOWN);
    this.rc.near = 0;
    this.rc.far = top + 12000;
    const hits = [];
    this.tiles.group.raycast(this.rc, hits);
    if (!hits.length) return null;
    let y = -Infinity;
    for (const h of hits) if (h.point.y > y && h.point.y < top) y = h.point.y;
    return y === -Infinity ? null : y;
  }

  // call every frame. pos = where you are (world); demAt(x, z) → { h, z } from the elevation data
  update(dt, pos, demAt) {
    if (!this.tiles || this.state === 'error') return;
    if (this.state === 'expired') return;
    const cam = this.camera;
    cam.updateMatrixWorld();
    // the real pixels (drawing buffer; in VR the headset's), so the detail is right on Quest and hi-dpi screens
    if (this.renderer.getDrawingBufferSize) this.renderer.getDrawingBufferSize(SIZE); else this.renderer.getSize(SIZE);
    if (SIZE.x > 0 && SIZE.y > 0) this.tiles.setResolution(cam, SIZE.x, SIZE.y);
    this.tiles.update();
    // a line of numbers every 5 s while not yet showing, every 30 s after
    const now = performance.now();
    if (now - (this.tLog || 0) > (this.showing ? 30000 : 5000)) {
      this.tLog = now;
      const st = this.tiles.stats, p = cam.getWorldPosition(new THREE.Vector3());
      glog(`status ${this.state}: models ${this.loaded}, failed ${this.failed}, queued ${st.queued}, downloading ${st.downloading}, parsing ${st.parsing}, inFrustum ${st.inFrustum}, visible ${st.visible}, refused ${st.refused || 0}, cache ${Math.round((this.tiles.lruCache.cachedBytes || 0) / 2 ** 20)} MB`
        + ` | camera x ${p.x.toFixed(0)} y ${p.y.toFixed(0)} z ${p.z.toFixed(0)}, resolution ${SIZE.x}×${SIZE.y}, errorTarget ${this.tiles.errorTarget}, shift ${this.shift.toFixed(1)} m, drawn ${this.tiles.group.visible}`);
    }
    if (this.state === 'loading' && !this.loaded && this.failed && (performance.now() - this.t0) / 1000 > GIVE_UP_S) {
      this.setState('error', `Google 3D の立体を表示できませんでした（${this.lastFail || '読み込みの失敗'}）`);
      return;
    }
    if (!this.showing || !pos) return;

    // the surface under you (roofs, bridges, trees): a few times a second
    this.tHit -= dt;
    if (this.tHit <= 0) {
      this.tHit = 0.12;
      const g = demAt(pos.x, pos.z).h;
      const y = this.surfaceAt(pos.x, pos.z, Math.max(pos.y, g) + 600);
      this.hit = y == null ? null : { x: pos.x, z: pos.z, y };
    }

    // line the tiles up with the elevation data: Google's heights are above the ellipsoid, the elevation tiles
    // above sea level (the geoid), tens of metres apart. Sample the ground around you and lower the tiles by a
    // low percentile of the difference (low, because roofs and trees only make the tiles higher).
    this.tSample -= dt;
    if (this.tSample <= 0) {
      this.tSample = this.samples.length < 40 ? 0.3 : 3;
      const a = Math.random() * Math.PI * 2, r = 150 + Math.random() * 1500;
      const x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r;
      const d = demAt(x, z);
      if (d.z >= 9) {
        const y = this.surfaceAt(x, z, Math.max(pos.y, d.h) + 1500);
        if (y != null) {
          const raw = y + this.shift - d.h;
          if (Math.abs(raw) < 200) {
            this.samples.push(raw);
            if (this.samples.length > 80) this.samples.shift();
            if (this.samples.length >= 8) {
              const s = [...this.samples].sort((p, q) => p - q);
              const want = s[Math.floor(s.length * 0.3)];
              if (Math.abs(want - this.shift) > 0.5) {
                if (this.hit) this.hit.y -= want - this.shift;
                if (Math.abs(want - this.shift) > 3) glog(`height match: tiles lowered ${want.toFixed(1)} m (${this.samples.length} samples)`);
                this.shift = want;
                this.place();
              }
            }
          }
        }
      }
    }
  }

  // the ground for the flight: never below the tiles' surface right under you
  groundAt(x, z, h) {
    const t = this.hit;
    if (this.showing && t && Math.abs(x - t.x) < 30 && Math.abs(z - t.z) < 30) return Math.max(h, t.y);
    return h;
  }

  // "Google Maps｜Data providers…" for the tiles now on screen (most frequent first)
  credit() {
    if (!this.showing) return '';
    const now = performance.now();
    if (now - this.tCredit > 1000) {
      this.tCredit = now;
      const parts = this.tiles.getAttributions().filter((a) => a.type === 'string' && a.value).map((a) => a.value);
      const data = parts.join('; ');
      this.creditText = data ? `Google Maps｜${data}` : 'Google Maps';
    }
    return this.creditText;
  }

  // one short line for the screen: which map is showing and, if not Google's, why
  label({ on, online, key }) {
    if (this.showing) return 'Google 3D';
    if (!on) return 'いつもの地図（Google 3D はオフ）';
    if (!key) return 'いつもの地図（Google のキーが入っていません）';
    if (this.state === 'error' || this.state === 'expired') return `いつもの地図（${this.error}）`;
    if (!online) return 'いつもの地図（ネットがありません）';
    if (this.state === 'loading') {
      const s = Math.round((performance.now() - this.t0) / 1000);
      return `いつもの地図（Google 3D を読み込み中… ${s} 秒${this.failed ? `・失敗 ${this.failed}` : ''}）`;
    }
    return 'いつもの地図';
  }

  dispose() {
    if (!this.tiles) return;
    this.tiles.dispose();
    this.tiles.group.removeFromParent();
    this.draco?.dispose();
    this.tiles = null;
    this.plugin = null;
    this.hit = null;
    this.samples = [];
    this.loaded = 0; this.failed = 0; this.lastFail = '';
    this.setState('off');
  }
}
