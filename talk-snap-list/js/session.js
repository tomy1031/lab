// One stretch of showing and telling: camera and microphone on, line to Gemini open, products go on the list.
// It knows nothing about the screen; it tells it through `on`.
import { Camera } from './camera.js';
import { Sound, VoiceGate } from './audio.js';
import { LiveLink } from './live.js';
import { TOOLS, instruction, reminder, sayBack } from './brain.js';
import { tryOrder } from './models.js';
import { cleanFeatures, cleanQty } from './store.js';
import { readyPhoto } from './image.js';
import { tidy, flat as norm, readTalk, nameAsSaid, wordsOf, closeness } from './words.js';

const SLEEP_MS = 150000;   // nobody talks for this long → Mimi falls asleep (battery, privacy, Google's free limit)
const SAME_MS = 9000;
const PAUSE_MS = 250;      // on top of the 0.7 s the voice gate waits: as long as Gemini waits until it takes it as the end
const ANSWER_MS = 2400;    // Gemini has finished its turn and used no tool: this long after she stopped, the app writes it down itself
const SILENT_MS = 5500;    // … or Gemini gave no sign at all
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
   * on: state(name, info), words(text, 'hear'|'wait'|'done'), level(0..1), item(kind, item, talk, undo), model(id)
   *     kind: add · change · tidy (something just written got its final words) · remove · photo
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
    this.talkedAt = Date.now(); this.frameAt = 0; this.talks = []; this.held = false; this.talking = false; this.readyAt = 0;
    try { await this.sound.start(stream, (b64, level) => this.#piece(b64, level)); }
    catch { this.stop('noSound'); return; }
    if (this.turn !== turn) return;
    this.#link();
    this.timer = setInterval(() => this.#tick(), 250);
    try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* the phone may say no */ }
  }

  stop(reason) {
    if (!this.running) return;
    this.#finish(); // said just before "Stop"
    this.turn = null;
    clearInterval(this.timer);
    this.link?.end(); this.link = null;
    this.sound?.stop(); this.sound = null;
    this.camera.stop();
    this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null;
    this.lock?.release?.().catch?.(() => {}); this.lock = null;
    this.talks = []; this.held = false; this.talking = false;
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
      said: (x) => { const now = Date.now(); const go = this.spoke && now - this.spoke.at < 3000; this.spoke = { from: go ? this.spoke.from : now, text: (go ? this.spoke.text : '') + x, at: now }; },
      // she is already talking about the next thing: Mimi does not talk over her
      audio: (b) => { if (!this.speaking) { this.speaking = true; this.mute = this.talking; } if (!this.held && !this.mute) this.sound?.play(b); },
      stopAudio: () => this.sound?.hush(),
      calls: (c) => { this.line = (this.line || Promise.resolve()).then(() => this.#calls(c)).catch((e) => console.warn('calls', e)); },
      turn: () => this.#turnOver(),
    });
    this.link.open();
  }
  #line(name, info = {}) {
    if (name === 'off') { this.stop(info.reason); return; }
    if (name === 'ready') { this.readyAt = Date.now(); this.on.model(info.model); }
    this.#set({ connecting: 'opening', ready: 'listening', again: 'again' }[name], info);
  }

  /** Language or version was changed: new line, same camera. */
  renew() { if (this.stream) { this.#finish(); this.talks = []; this.#link(); } }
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
  // A "talk" is what she says between two pauses: when, in which words, and what came of it.

  #piece(b64, level) {
    if (this.held || !this.link) return;
    const talking = this.gate.feed(level);
    this.link.sound(b64, talking);
    const now = Date.now();
    if (talking) {
      this.talkedAt = now;
      let t = this.talks.at(-1);
      if (!t || (!this.talking && now - t.to > PAUSE_MS)) t = this.#newTalk(now - 300);
      t.to = now;
    }
    this.talking = talking;
    this.on.level(talking ? Math.min(1, level * 7) : 0);
  }
  #newTalk(from) {
    const t = { from, to: from, raw: '', text: '', items: [], names: [], autos: [], called: 0, left: 0, over: 0 };
    this.talks.push(t);
    if (this.talks.length > 12) this.talks.shift();
    return t;
  }
  #open(t) { return !t.called && !t.left; }
  /** Nothing more will come for what she said so far. */
  #finish() { for (const t of this.talks || []) { if (t.check) this.#check(t); if (this.#open(t) && t.text) this.#leftOut(t, true); } }

  #heard(text) {
    const now = Date.now(), prev = this.talks.at(-2);
    this.talkedAt = now;
    let t = this.talks.at(-1);
    if (!t || (!this.talking && now - t.to > 4000)) { t = this.#newTalk(now - 1500); t.to = now; } // too quiet for the gate, but Gemini heard it
    else if (prev && !prev.over && now - t.from < 450 && now - prev.to < 2000) t = prev; // the written words come a moment after the voice
    if (!this.talking) t.to = Math.max(t.to, now - 500);
    const was = t.text;
    t.raw += text;
    t.text = tidy(t.raw);
    this.on.words(t.text, t.called ? 'done' : 'hear');
    t.heardAt = now;
    for (const i of new Set(t.items)) if (this.store.has(i) && i.said.endsWith(was)) this.store.change(i, { said: `${i.said.slice(0, i.said.length - was.length)}${was ? '' : ' '}${t.text}` }, { log: false }); // the last words came after the thing was written down
  }
  get #lang() { return this.d.settings.get('talk'); }

  #turnOver() {
    const now = Date.now();
    this.speaking = this.mute = false;
    for (const t of this.talks) if (!t.over && t.to < now - 150 && !(this.talking && t === this.talks.at(-1))) t.over = now;
    if (!this.talking) this.link?.settled();
  }

  /** Talk that is over and that Gemini did nothing with. */
  #watch(now) {
    for (const t of this.talks) {
      if (t.check && now - Math.max(t.heardAt || 0, t.called) > 900 && !(this.talking && t === this.talks.at(-1))) this.#check(t);
      if (!this.#open(t) || t.text.length < 2 || (this.talking && t === this.talks.at(-1))) continue;
      const since = now - Math.max(t.to, this.readyAt);
      if (this.state === 'listening' && ((t.over && now - t.over > 700 && since > ANSWER_MS) || since > SILENT_MS)) this.#leftOut(t);
      else if (since > 400 && !t.waits) { t.waits = true; this.on.words(t.text, 'wait'); }
    }
    if (this.toNote && !this.talking && this.state === 'listening') { const { t, at } = this.toNote; this.toNote = null; if (!t.called && now - at < 8000) this.link?.note(reminder(t.text)); }
  }

  /** All her words have come in: hold the names (and the number) Gemini wrote against them once more. */
  #check(t) {
    const todo = t.check; t.check = null;
    for (const { item, first, given, name, features, single } of todo) {
      if (!this.store.has(item) || item.by !== 'gemini' || item.name !== name) continue; // changed since
      const r = nameAsSaid(first, t.text, this.#lang, given), patch = {};
      if (r.how && r.name !== item.name) patch.name = r.name;
      if (r.how && norm(r.features.join()) !== norm(item.features.join()) && norm(item.features.join()) === norm(features.join())) patch.features = r.features;
      if (single && item.qty === 1) { const own = readTalk(t.text, this.#lang); if (own.kind === 'items' && own.items.length === 1 && own.items[0].qty > 1) patch.qty = own.items[0].qty; }
      if (Object.keys(patch).length) this.store.change(item, patch, { log: false }).then(() => this.on.item('tidy', item, t)).catch((e) => console.warn('list', e));
    }
  }

  /** Are these words on the list already? (One sentence with a long pause in it reaches us as two talks.) */
  #written(t) {
    const words = wordsOf(t.text, this.#lang);
    if (!words.length) return false;
    for (const i of this.store.items.slice(-4)) {
      if (i.updatedAt < t.from) continue;
      const on = new Set(wordsOf(`${i.name}、${i.features.join('、')}`, this.#lang)), own = new Set(this.talks.filter((x) => x !== t && x.items.includes(i)).flatMap((x) => wordsOf(x.text, this.#lang)));
      if (words.filter((w) => on.has(w) && !own.has(w)).length / words.length >= 0.5) return true;
    }
    return false;
  }

  /** Gemini heard her but used no tool: her words go on the list as the app understands them, and Gemini is asked once more. */
  #leftOut(t, last = false) {
    const now = Date.now(), text = t.text;
    t.left = now;
    // Mimi's own voice came back through the microphone (she spoke first, then the same words came in), or it is there already
    if ((this.spoke && this.spoke.from < t.from + 400 && t.from - this.spoke.at < 3000 && norm(text).length > 3 && closeness(text, this.spoke.text) > 0.75) || this.#written(t)) { t.called = now; return; }
    const own = readTalk(text, this.#lang), newest = this.store.newest, near = newest && now - newest.updatedAt < 90000;
    const oops = (e) => { console.warn('list', e); this.on.state('problem', { reason: e?.name === 'QuotaExceededError' ? 'full' : 'save' }); };
    this.line = (this.line || Promise.resolve()).then(async () => {
      if (t.called) return; // it came after all
      if (own.kind === 'qty' || own.kind === 'more') {
        if (!near || !this.store.has(newest)) return;
        const more = own.kind === 'more' ? cleanFeatures(own.features).filter((f) => !newest.features.some((g) => norm(g) === norm(f))) : [];
        if (own.kind === 'qty' ? own.qty === newest.qty : !more.length) return;
        await this.store.change(newest, { ...(own.kind === 'qty' ? { qty: own.qty } : { features: [...newest.features, ...more] }), said: `${newest.said} ${text}`.trim() });
        t.items.push(newest);
        this.sound?.pop(); this.on.item('change', newest, t);
      } else if (own.kind === 'items') {
        const spans = windows(own.items.map((i) => i.name), text, t.from - 600, t.to + 500);
        for (const [n, i] of own.items.entries()) {
          if (near && now - newest.updatedAt < SAME_MS && norm(newest.name) === norm(i.name) && i.features.every((f) => newest.features.some((g) => norm(g) === norm(f)))) continue;
          const item = await this.store.add({ ...i, said: text, by: 'app' });
          t.items.push(item); t.autos.push({ item, note: item.note });
          this.#photo(item, spans[n]);
          this.sound?.pop(); this.on.item('add', item, t);
        }
      }
    }).catch(oops);
    if (this.running) this.on.words(text, own.kind === 'chat' ? 'hear' : 'done');
    if (!last) this.toNote = { t, at: now };
  }

  // ---- what Gemini does with the list ----

  /** The talk a tool call belongs to: the one that holds the name, otherwise the oldest one still waiting. */
  #talkOf(name) {
    const now = Date.now(), late = [...this.talks].reverse(), has = (t) => inText(t.text, name) >= 0;
    return (name && (late.find((t) => !t.called && has(t)) || late.find((t) => now - t.to < 15000 && has(t))))
      || this.talks.find((t) => this.#open(t) && now - t.to < 20000 && (t.text || !(this.talking && t === late[0])))
      || late.find((t) => !t.called && now - t.to < 20000)
      || late.find((t) => now - t.to < 20000) || Object.assign(this.#newTalk(now - 4000), { to: now });
  }

  async #calls(calls) {
    const say = sayBack[this.#lang] || sayBack.en, link = this.link, used = new Set(), out = [];
    const adds = calls.filter((c) => c.name === 'add_item').map((c) => ({ c, name: c.args?.name || '', t: this.#talkOf(c.args?.name) }));
    // products of the same breath each get their own moment; the ones from an earlier message count too
    for (const t of new Set(adds.map((a) => a.t))) {
      const mine = adds.filter((a) => a.t === t), spans = windows([...t.names, ...mine.map((a) => a.name)], t.text, t.from - 600, t.to + 500).slice(t.names.length);
      mine.forEach((a, i) => { a.span = spans[i]; a.single = mine.length + t.names.length === 1; });
      t.names.push(...mine.map((a) => a.name));
    }
    for (const c of calls) {
      const a = c.args && typeof c.args === 'object' ? c.args : {}, add = adds.find((x) => x.c === c), t = add?.t || this.#talkOf();
      let res;
      used.add(t);
      try {
        if (add) res = await this.#add(a, t, add, say);
        else if (c.name === 'change_item') res = await this.#change(a, t, say);
        else if (c.name === 'remove_item') res = await this.#remove(a, t, say);
        else if (c.name === 'take_photo') res = await this.#rephoto(a, say);
        else if (c.name === 'not_a_product') res = await this.#nothing(t);
        else res = { result: 'no such tool' };
      } catch (e) { console.warn('list', e); res = { result: 'not saved' }; this.on.state('problem', { reason: e?.name === 'QuotaExceededError' ? 'full' : 'save' }); }
      out.push({ ...(c.id ? { id: c.id } : {}), name: c.name, response: { ...res, newest: this.store.items.slice(-5).map((i) => ({ item_id: i.ref, name: i.name, quantity: i.qty })) } });
    }
    for (const t of used) { t.called = Date.now(); this.on.words(t.text, 'done'); }
    // the app had split her words another way: what Gemini wrote covers it now
    for (const t of used) for (const x of t.autos.filter((y) => !y.met && adds.some((a) => a.t === t))) if (this.store.has(x.item) && x.item.by === 'app' && t.items.some((i) => i !== x.item && i.by === 'gemini' && norm(`${i.name}${i.features.join('')}`).includes(norm(x.item.name)))) await this.store.forget(x.item);
    if (!this.talking) link?.settled();
    link?.answer(out);
  }

  async #add(a, t, { span, single }, say) {
    const given = cleanFeatures(a.features), first = a.name || given[0] || '';
    if (!String(first).trim()) return { result: 'no name heard', say: '' };
    // the name in the words she said. Not all of them may have come in yet, so anything less clear waits for #check
    const as = nameAsSaid(first, t.text, this.#lang, given), now = /same|more/.test(as.how), name = now ? as.name : String(first), features = now ? as.features : given;
    const qty = cleanQty(a.quantity), check = (item) => (t.check ||= []).push({ item, first, given: [...given], name: item.name, features: item.features, single });

    // the app wrote this one down already, because Gemini took too long
    const auto = t.autos.find((x) => !x.met && (norm(x.item.name).includes(norm(name)) || norm(name).includes(norm(x.item.name)))) || (single && t.autos.find((x) => !x.met));
    if (auto) {
      auto.met = true;
      const item = auto.item;
      if (!this.store.has(item)) return { result: 'the speaker took this one back', say: '' };
      if (item.by === 'app') { await this.store.change(item, { name, features, qty, by: 'gemini' }, { into: auto.note }); check(item); this.on.item('tidy', item, t); }
      return { result: 'saved', item_id: item.ref, say: say.add(item) };
    }
    // the same thing again with nothing new: Mimi heard herself, or "no, four" came in as a new product
    const last = this.store.newest;
    if (last && Date.now() - last.updatedAt < SAME_MS && (t.called || !t.items.includes(last)) && norm(last.name) === norm(name) && features.every((f) => last.features.some((g) => norm(g) === norm(f)))) {
      const again = qty !== last.qty && qty > 1;
      if (again) { await this.store.change(last, { qty }); this.on.item('change', last, t); }
      t.items.push(last);
      return again ? { result: 'changed', item_id: last.ref, say: say.change(last, 'qty') } : { result: 'already on the list', item_id: last.ref, say: '' };
    }
    const item = await this.store.add({ name, features, qty, said: t.text, by: 'gemini' });
    t.items.push(item);
    check(item);
    this.#photo(item, span);
    this.sound?.pop();
    this.on.item('add', item, t);
    return { result: 'saved', item_id: item.ref, say: say.add(item) };
  }

  async #change(a, t, say) {
    const item = a.item_id == null ? this.store.newest : this.store.byRef(a.item_id);
    if (!item || !this.store.has(item)) return { result: 'not on the list', say: say.none() };
    const patch = {}, base = Array.isArray(a.features) ? cleanFeatures(a.features) : item.features;
    if (a.name) { const r = nameAsSaid(a.name, t.text, this.#lang), to = /same|more|title/.test(r.how) ? r.name : String(a.name); if (norm(to) !== norm(item.name)) patch.name = to; }
    const more = cleanFeatures(a.more_features).filter((f) => !base.some((g) => norm(g) === norm(f)));
    if (Array.isArray(a.features) || more.length) patch.features = [...base, ...more];
    if (a.quantity != null && cleanQty(a.quantity) !== item.qty) patch.qty = a.quantity;
    const kind = 'qty' in patch ? 'qty' : 'name' in patch ? 'name' : 'features';
    if (t.text && !t.items.includes(item) && !item.said.endsWith(t.text)) patch.said = `${item.said} ${t.text}`.trim();
    const auto = t.autos.find((x) => x.item === item && item.by === 'app');
    if (auto) { auto.met = true; patch.by = 'gemini'; }
    t.items.push(item);
    await this.store.change(item, patch, { into: auto?.note });
    this.sound?.pop();
    this.on.item(auto ? 'tidy' : 'change', item, t);
    return { result: 'changed', item_id: item.ref, say: say.change(item, kind) };
  }

  /** Only chat. If the app had taken it for a product, that goes again. */
  async #nothing(t) {
    const now = Date.now();
    for (const x of this.talks) if (!x.called && x !== t && x.to < t.to) x.called = now;
    const wrong = t.autos.filter((x) => !x.met && this.store.has(x.item) && x.item.by === 'app').map((x) => x.item);
    if (wrong.length) this.on.item('remove', wrong[0], t, await this.store.remove(wrong));
    return { result: 'ok', say: '' };
  }

  async #remove(a, t, say) {
    const item = this.store.byRef(a.item_id);
    if (!item) return { result: 'not on the list', say: say.none() };
    const undo = await this.store.remove([item]);
    this.on.item('remove', item, t, undo);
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

  // ---- every quarter second ----

  #tick() {
    const now = Date.now();
    if (this.held) { this.talkedAt = now; return; }
    if (now - this.talkedAt > SLEEP_MS) { this.stop('asleep'); return; }
    this.#watch(now);
    // Gemini sees the camera once a second while she talks, and now and then in between
    const due = this.talking || now - this.talkedAt < 2500 ? 1000 : 4000;
    if (this.state === 'listening' && now - this.frameAt >= due && !this.sending) {
      this.frameAt = now; this.sending = true;
      this.camera.frame().then((b) => { if (b) this.link?.picture(b); }).catch(() => {}).finally(() => { this.sending = false; });
    }
  }
}
