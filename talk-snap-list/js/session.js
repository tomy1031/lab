// One stretch of showing and telling: camera and microphone on, line to Gemini open, products go on the list.
// It knows nothing about the screen; it tells it through `on`.
import { Camera } from './camera.js';
import { Sound, VoiceGate } from './audio.js';
import { LiveLink } from './live.js';
import { TOOLS, instruction, sayBack } from './brain.js';
import { tryOrder } from './models.js';
import { cleanFeatures, cleanQty } from './store.js';
import { readyPhoto } from './image.js';

const SLEEP_MS = 150000;   // nobody talks for this long → Mimi falls asleep (battery, privacy, Google's free limit)
const SAME_MS = 9000;
const norm = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[\s\p{P}\p{S}]+/gu, '');
const inText = (text, part) => { const p = norm(part); return p ? norm(text).indexOf(p) : -1; };

/** The moments each product was talked about, when several were said in one go. */
export function windows(names, text, from, to) {
  if (names.length < 2) return names.map(() => [from, to]);
  const len = norm(text).length || 1;
  let at = names.map((n) => inText(text, n));
  // names that are not in the text, or in another order: share the time evenly
  if (at.some((v, i) => v < 0 || (i && v <= at[i - 1]))) at = names.map((_, i) => (i / names.length) * len);
  const edge = at.map((v, i) => (i ? from + (to - from) * Math.max(0, v / len - 0.04) : from));
  return edge.map((a, i) => [a, edge[i + 1] ?? to]);
}

export class Session {
  /**
   * deps: store, settings, video, getMedia(constraints), WebSocketImpl, makeSound, wakeLock
   * on: state(name, info), words(text, final), level(0..1), item(kind, item), loose({text, from, to}) , model(id)
   */
  constructor(deps, on) {
    this.d = deps; this.on = on;
    this.store = deps.store;
    this.camera = new Camera(deps.video);
    this.picks = new Map(); // item id → other shots to choose from, while this stretch lasts
    this.state = 'off';
  }

  get running() { return this.state !== 'off'; }
  #set(state, info = {}) { this.state = state; this.on.state(state, info); }

  async start() {
    if (this.running) return;
    this.#set('opening');
    const turn = (this.turn = {});
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* only on iPhones */ }
    let stream;
    const get = this.d.getMedia || ((c) => navigator.mediaDevices.getUserMedia(c));
    const sound = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    try {
      if (!this.d.getMedia && !navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotSupportedError' });
      try { stream = await get({ audio: sound, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } }); }
      catch (e) { if (e?.name !== 'OverconstrainedError') throw e; stream = await get({ audio: true, video: { facingMode: 'environment' } }); }
    } catch (e) {
      const name = e?.name || '';
      this.#set('off', { reason: /NotAllowed|Security|Permission/.test(name) ? 'blocked' : /NotFound|NotSupported/.test(name) ? 'noCamera' : 'busyCamera' });
      return;
    }
    if (this.turn !== turn) { stream.getTracks().forEach((t) => t.stop()); return; } // closed while the phone was asking
    this.stream = stream;
    for (const t of stream.getTracks()) t.addEventListener?.('ended', () => { if (this.stream === stream) this.stop('lost'); });
    for (const t of stream.getVideoTracks()) t.applyConstraints?.({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {}); // things are held close
    this.camera.start(stream.getVideoTracks().length && globalThis.MediaStream ? new MediaStream(stream.getVideoTracks()) : stream);
    this.gate = new VoiceGate();
    this.sound = (this.d.makeSound || (() => new Sound()))();
    this.sound.voice = this.d.settings.get('voice');
    this.talkedAt = Date.now(); this.frameAt = 0; this.u = null; this.held = false;
    try { await this.sound.start(stream, (b64, level) => this.#piece(b64, level)); }
    catch { this.stop('noSound'); return; }
    if (this.turn !== turn) return;
    this.#link();
    this.timer = setInterval(() => this.#tick(), 250);
    try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* the phone may say no */ }
  }

  stop(reason) {
    if (!this.running) return;
    this.turn = null;
    clearInterval(this.timer);
    this.link?.end(); this.link = null;
    this.sound?.stop(); this.sound = null;
    this.camera.stop();
    this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null;
    this.lock?.release?.().catch?.(() => {}); this.lock = null;
    this.u = null; this.held = false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* */ }
    this.#set('off', { reason });
  }

  #link() {
    const s = this.d.settings;
    this.link?.end();
    this.link = new LiveLink({
      key: s.key, models: tryOrder(s.get('model')), lang: s.get('talk'), tools: TOOLS, WebSocketImpl: this.d.WebSocketImpl,
      instruction: () => instruction(s.get('talk'), this.store.items.slice(-12)),
    }, {
      state: (name, info) => this.#line(name, info),
      heard: (t) => this.#heard(t),
      said: () => {},
      audio: (b) => { if (!this.held) this.sound?.play(b); },
      stopAudio: () => this.sound?.hush(),
      calls: (c) => { this.line = (this.line || Promise.resolve()).then(() => this.#calls(c)).catch((e) => console.warn('calls', e)); },
      turn: () => this.#turnOver(),
    });
    this.link.open();
  }
  #line(name, info = {}) {
    if (name === 'off') { this.stop(info.reason); return; }
    if (name === 'ready') this.on.model(info.model);
    this.#set({ connecting: 'opening', ready: 'listening', again: 'again' }[name], info);
  }

  /** Language or version was changed: new line, same camera. */
  renew() { if (this.stream) { this.u = null; this.#link(); } }
  nudge() { this.link?.nudge(); }
  setVoice(on) { if (this.sound) { this.sound.voice = on; if (!on) this.sound.hush(); } }

  /** While a window is open the microphone rests, so nothing gets on the list by accident. */
  hold(on) {
    if (!this.running || this.held === on) return;
    this.held = on;
    this.talkedAt = Date.now();
    if (on) { this.link?.soundEnd(); this.sound?.hush(); this.on.level(0); } else this.link?.nudge();
  }

  // ---- what she says ----

  #piece(b64, level) {
    if (this.held || !this.link) return;
    const talking = this.gate.feed(level);
    this.link.sound(b64, talking);
    const now = Date.now();
    if (talking) {
      this.talkedAt = now;
      if (!this.u || this.u.over) this.#newTalk(now - 300);
      this.u.to = now;
    }
    this.talking = talking;
    this.on.level(talking ? Math.min(1, level * 7) : 0);
  }
  #newTalk(from) { this.before = this.u; this.u = { from, to: from, text: '', items: [], over: 0 }; }

  #heard(text) {
    const now = Date.now();
    this.talkedAt = now;
    let u = this.u;
    if (!u || (u.over && (this.talking || now - u.over > 4000))) { this.#newTalk(now - 1500); u = this.u; u.to = now; }
    u.text += text;
    this.on.words(u.text.trim(), false);
    if (u.over) for (const i of u.items) this.store.change(i, { said: u.text.trim() }); // the last words came after the item
  }

  #turnOver() {
    const u = this.u;
    if (!u || this.talking || u.over) return;
    u.over = Date.now();
    this.link?.settled();
    this.on.words(u.text.trim(), true);
    if (u.items.length || u.text.trim().length < 3) return;
    // Gemini wrote nothing down: after a moment, offer her words as they are
    setTimeout(() => { if (!u.items.length && this.running) this.on.loose({ text: u.text.trim(), from: u.from, to: u.to }); }, 1200);
  }

  // ---- what Gemini does with the list ----

  async #calls(calls) {
    const lang = this.d.settings.get('talk'), say = sayBack[lang] || sayBack.en, link = this.link;
    // the talk these calls belong to: the one that holds the names, otherwise the newest finished one
    const adds = calls.filter((c) => c.name === 'add_item');
    let u = this.u;
    if (u && this.talking && !u.text && this.before) u = this.before;
    if (this.before && adds.length && this.before.text && inText(u?.text, adds[0].args?.name) < 0 && inText(this.before.text, adds[0].args?.name) >= 0) u = this.before;
    if (!u) { this.#newTalk(Date.now() - 4000); u = this.u; u.to = Date.now(); }
    // products of the same breath that came in an earlier message count too, so each gets its own moment
    const earlier = (u.added ||= []);
    const spans = windows([...earlier, ...adds.map((c) => c.args?.name)], u.text, u.from - 600, u.to + 500).slice(earlier.length);
    earlier.push(...adds.map((c) => c.args?.name));
    const out = [];
    for (const c of calls) {
      const a = c.args && typeof c.args === 'object' ? c.args : {};
      let res;
      try {
        if (c.name === 'add_item') res = await this.#add(a, u, spans[adds.indexOf(c)], say);
        else if (c.name === 'change_item') res = await this.#change(a, u, say);
        else if (c.name === 'remove_item') res = await this.#remove(a, say);
        else if (c.name === 'take_photo') res = await this.#rephoto(a, say);
        else res = { result: 'no such tool' };
      } catch (e) { console.warn('list', e); res = { result: 'not saved' }; this.on.state('problem', { reason: e?.name === 'QuotaExceededError' ? 'full' : 'save' }); }
      out.push({ ...(c.id ? { id: c.id } : {}), name: c.name, response: { ...res, newest: this.store.items.slice(-5).map((i) => ({ item_id: i.ref, name: i.name, quantity: i.qty })) } });
    }
    if (u === this.u && !this.talking) u.over = Date.now();
    this.on.words(u.text.trim(), true);
    link?.settled();
    link?.answer(out);
  }

  async #add(a, u, span, say) {
    const features = cleanFeatures(a.features), name = a.name || features[0] || '', last = this.store.newest;
    if (!String(name).trim()) return { result: 'no name heard', say: '' };
    // the same thing again with nothing new: Mimi heard herself, or "no, four" came in as a new product
    if (last && Date.now() - last.updatedAt < SAME_MS && (u.over || !u.items.includes(last)) && norm(last.name) === norm(name) && features.every((f) => last.features.some((g) => norm(g) === norm(f)))) {
      const qty = cleanQty(a.quantity);
      if (qty !== last.qty && qty > 1) { await this.store.change(last, { qty }); u.items.push(last); this.on.item('change', last); return { result: 'changed', item_id: last.ref, say: say.change(last, 'qty') }; }
      u.items.push(last);
      return { result: 'already on the list', item_id: last.ref, say: '' };
    }
    const item = await this.store.add({ name, features, qty: a.quantity, said: u.text.trim() });
    u.items.push(item);
    this.#photo(item, span);
    this.sound?.pop();
    this.on.item('add', item);
    return { result: 'saved', item_id: item.ref, say: say.add(item) };
  }

  async #change(a, u, say) {
    const item = a.item_id == null ? this.store.newest : this.store.byRef(a.item_id);
    if (!item) return { result: 'not on the list', say: say.none() };
    const patch = {};
    if (a.name && norm(a.name) !== norm(item.name)) patch.name = a.name;
    const base = Array.isArray(a.features) ? cleanFeatures(a.features) : item.features;
    const more = cleanFeatures(a.more_features).filter((f) => !base.some((g) => norm(g) === norm(f)));
    if (Array.isArray(a.features) || more.length) patch.features = [...base, ...more];
    if (a.quantity != null && cleanQty(a.quantity) !== item.qty) patch.qty = a.quantity;
    const text = u.text.trim();
    if (text && !u.items.includes(item) && !item.said.endsWith(text)) patch.said = `${item.said} ${text}`.trim();
    u.items.push(item);
    await this.store.change(item, patch);
    this.sound?.pop();
    this.on.item('change', item);
    return { result: 'changed', item_id: item.ref, say: say.change(item, 'qty' in patch ? 'qty' : 'name' in patch ? 'name' : 'features') };
  }

  async #remove(a, say) {
    const item = this.store.byRef(a.item_id);
    if (!item) return { result: 'not on the list', say: say.none() };
    const undo = await this.store.remove([item]);
    this.on.item('remove', item, undo);
    return { result: 'removed', say: say.remove() };
  }

  async #rephoto(a, say) {
    const item = (a.item_id == null ? null : this.store.byRef(a.item_id)) || this.store.newest;
    if (!item) return { result: 'not on the list', say: say.none() };
    const shot = await this.camera.now(700);
    if (!shot) return { result: 'no picture' };
    await this.store.setPhoto(item, await readyPhoto(shot.blob));
    this.on.item('photo', item);
    return { result: 'new photo taken', item_id: item.ref, say: say.photo() };
  }

  #photo(item, [from, to]) {
    const shot = this.camera.best(from, to);
    if (!shot) return;
    const others = this.camera.others(from, to, shot);
    if (others.length) { this.picks.set(item.id, [shot, ...others]); if (this.picks.size > 12) this.picks.delete(this.picks.keys().next().value); }
    readyPhoto(shot.blob).then((p) => this.store.setPhoto(item, p)).catch((e) => { console.warn('photo', e); this.on.state('problem', { reason: e?.name === 'QuotaExceededError' ? 'full' : 'save' }); });
  }

  /** Her words that Gemini left out, put on the list as they are. */
  async keep({ text, from, to }) {
    const item = await this.store.add({ name: text.slice(0, 60), features: text.length > 60 ? [text] : [], said: text });
    this.#photo(item, [from - 600, to + 500]);
    this.on.item('add', item);
    return item;
  }

  // ---- every quarter second ----

  #tick() {
    const now = Date.now();
    if (this.held) { this.talkedAt = now; return; }
    if (now - this.talkedAt > SLEEP_MS) { this.stop('asleep'); return; }
    // Gemini sees the camera once a second while she talks, and now and then in between
    const due = this.talking || now - this.talkedAt < 2500 ? 1000 : 4000;
    if (this.state === 'listening' && now - this.frameAt >= due && !this.sending) {
      this.frameAt = now; this.sending = true;
      this.camera.frame().then((b) => { if (b) this.link?.picture(b); }).catch(() => {}).finally(() => { this.sending = false; });
    }
  }
}
