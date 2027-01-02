// The line to Gemini Live (BidiGenerateContent over a WebSocket), made to be forgotten about:
// it re-opens itself, carries the talk over, and sends again what was said while the line was down.
//
//   → { setup } ← { setupComplete }
//   → { realtimeInput: { audio | video | audioStreamEnd } }   16 kHz sound · JPEG, at most one a second
//   ← { serverContent: { inputTranscription, outputTranscription, modelTurn, turnComplete, interrupted } }
//   ← { toolCall: { functionCalls } }   → { toolResponse: { functionResponses } }
//   ← { sessionResumptionUpdate } ← { goAway }
//
// Google's limits this has to live with: with a camera a session ends after 2 minutes unless
// contextWindowCompression is on; one connection lasts about 10 minutes (goAway comes first), and the
// next one continues the talk with the resumption handle.

const URL_BASE = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
const SETUP_MS = 9000;
const QUIET_KEEP = 4;    // chunks (0.1 s each) kept from before someone speaks
const TALK_KEEP = 450;   // at most 45 s of unanswered talk is sent again
const RETRY_MS = [200, 800, 2000, 4000, 8000, 8000];

const decoder = new TextDecoder();
const frameText = async (d) => (typeof d === 'string' ? d : d?.text ? d.text() : decoder.decode(d));

/** Why Google closed the line. The reason text never holds the key. */
export function closeReason(ev) {
  const r = typeof ev?.reason === 'string' ? ev.reason : '';
  if (/quota|exhaust|rate.?limit|too many|billing/i.test(r)) return 'limit';
  if (/api.?key|permission|unauthori[sz]ed|unregistered/i.test(r)) return 'badKey';
  if (/not found|not supported for|unsupported model|invalid model|not available/i.test(r)) return 'noModel';
  if (ev?.code === 1007 || /unknown name|invalid json|cannot find field|invalid.?argument/i.test(r)) return 'badSetup';
  if (ev?.code === 1008) return 'noModel';
  return 'network';
}

// A tool call must not get lost because she is already talking about the next thing (Google drops what it was doing
// when someone talks over it, unless told otherwise), and it is answered at once, so Gemini can wait for the answer.
// Gemini 4 Live runs tools on the side by default; it has been reported to end such a turn without calling any.

/** The setup message. `level` leaves out newer options one step at a time, for models that refuse them. */
export function makeSetup({ model, lang, instruction, tools, handle, level = 0 }) {
  const s = {
    model: `models/${model}`,
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Leda' } } } },
    systemInstruction: { parts: [{ text: instruction }] },
    tools: [{ functionDeclarations: level < 1 ? tools.map((t) => ({ ...t, behavior: 'BLOCKING' })) : tools }],
    // she may stop to look at the product: wait a little before taking it as the end
    realtimeInputConfig: { automaticActivityDetection: { prefixPaddingMs: 300, silenceDurationMs: 900 }, ...(level < 2 ? { activityHandling: 'NO_INTERRUPTION' } : {}) },
    inputAudioTranscription: level < 2 ? { languageCodes: [lang === 'ja' ? 'ja-JP' : 'en-US'] } : {},
    outputAudioTranscription: {},
  };
  if (level < 3) {
    // a short memory is enough here, and it keeps a free key inside its limit
    s.contextWindowCompression = level < 1 ? { triggerTokens: '24000', slidingWindow: { targetTokens: '8000' } } : { slidingWindow: {} };
    s.sessionResumption = handle ? { handle } : {};
  }
  return s;
}

/**
 * opts: key, models[], lang, instruction() , tools[], WebSocketImpl
 * on:   state('connecting'|'ready'|'again'|'off', info), heard(text), said(text), audio(base64), stopAudio(), calls([...]), turn()
 */
export class LiveLink {
  constructor(opts, on) {
    this.o = opts;
    this.on = on;
    this.models = [...opts.models];
    this.level = 0;
    this.handle = null;
    this.ws = null;
    this.ready = false;
    this.ended = false;
    this.tries = 0;
    this.talk = [];        // sound since the last answer
    this.waiting = false;  // true while something she said has not been answered
    this.WS = opts.WebSocketImpl || globalThis.WebSocket;
  }

  open() { this.on.state('connecting'); this.#connect(); }

  end() {
    this.ended = true;
    clearTimeout(this.timer); clearTimeout(this.swapTimer); clearTimeout(this.setupTimer);
    const ws = this.ws;
    this.ws = null; this.ready = false; this.talk = [];
    try { ws?.close(1000); } catch { /* closed already */ }
  }

  #send(msg) {
    if (!this.ready || this.ws?.readyState !== 1) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  /** One 0.1 s piece of sound. speaking = someone is talking right now. */
  sound(b64, speaking) {
    this.talk.push(b64);
    this.run = speaking ? (this.run || 0) + 1 : 0;
    if (speaking) { this.waiting = true; this.heardAt = Date.now(); }
    else if (this.waiting && Date.now() - this.heardAt > 12000) this.waiting = false; // no answer ever came
    const keep = this.waiting ? TALK_KEEP : QUIET_KEEP;
    if (this.talk.length > keep) this.talk.splice(0, this.talk.length - keep);
    this.#send({ realtimeInput: { audio: { data: b64, mimeType: 'audio/pcm;rate=16000' } } });
  }
  /** The microphone rests for a while (a window is open): lets Gemini finish what it already heard. */
  soundEnd() { this.#send({ realtimeInput: { audioStreamEnd: true } }); }
  picture(b64) { return this.#send({ realtimeInput: { video: { data: b64, mimeType: 'image/jpeg' } } }); }
  /** A written note from the app itself. */
  note(text) { return this.#send({ realtimeInput: { text } }); }
  answer(functionResponses) { return this.#send({ toolResponse: { functionResponses } }); }
  /** What was said is written down: no need to send it again after a break. */
  settled() {
    const keep = QUIET_KEEP + (this.run || 0); // she may be talking about the next thing already
    this.waiting = this.run > 0;
    if (this.talk.length > keep) this.talk.splice(0, this.talk.length - keep);
  }

  #connect() {
    if (this.ended) return;
    const model = this.models[0];
    this.ready = false;
    let ws;
    try { ws = new this.WS(`${URL_BASE}?key=${encodeURIComponent(this.o.key)}`); } catch { this.#failed('network'); return; }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    clearTimeout(this.setupTimer);
    this.setupTimer = setTimeout(() => { if (this.ws === ws && !this.ready) { this.ws = null; try { ws.close(); } catch { /* */ } this.#failed('slow'); } }, SETUP_MS);
    ws.onopen = () => {
      if (this.ws !== ws) { ws.close(); return; }
      ws.send(JSON.stringify({ setup: makeSetup({ model, lang: this.o.lang, instruction: this.o.instruction(), tools: this.o.tools, handle: this.handle, level: this.level }) }));
    };
    let line = Promise.resolve(); // keeps messages in order even when reading one takes a moment
    ws.onmessage = (ev) => { line = line.then(async () => { const t = await frameText(ev.data); if (this.ws === ws) this.#got(JSON.parse(t), model); }).catch(() => {}); };
    ws.onclose = (ev) => {
      if (this.ws !== ws) return;
      const was = this.ready;
      this.ws = null; this.ready = false;
      clearTimeout(this.setupTimer); clearTimeout(this.swapTimer);
      const why = closeReason(ev);
      if (was && why !== 'limit' && why !== 'badKey') this.#again();
      // Google answered and hung up without a reason we know, twice: leave out a newer option
      else if (why === 'network' && ev?.code && ev.code !== 1006 && (this.odd = (this.odd || 0) + 1) > 1 && this.level < 3) this.#failed('badSetup');
      else this.#failed(why);
    };
  }

  /** The line could not be opened: try it another way, or give up and say why. */
  #failed(why) {
    clearTimeout(this.setupTimer);
    if (this.ended) return;
    if (why === 'badKey' || why === 'limit') { this.#off(why); return; }
    if (this.handle && why !== 'network') { this.handle = null; this.#connect(); return; } // the old talk is gone: start a new one
    if (why === 'badSetup' && this.level < 3) { this.level++; this.#connect(); return; }
    if (why !== 'network' && this.models.length > 1) {
      const lost = this.models.shift();
      this.level = 0;
      this.on.state('connecting', { lost, why });
      this.#connect();
      return;
    }
    if (why !== 'network') { this.#off('noModel'); return; }
    this.#again();
  }

  #again() {
    if (this.tries >= RETRY_MS.length) { this.#off('network'); return; }
    this.on.state('again');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.#connect(), RETRY_MS[this.tries++]);
  }
  /** The phone is back online: do not wait for the next try. */
  nudge() { if (!this.ended && !this.ready && !this.ws) { clearTimeout(this.timer); this.#connect(); } }

  #off(reason) { this.end(); this.on.state('off', { reason }); }

  #got(msg, model) {
    if (msg.setupComplete !== undefined) {
      clearTimeout(this.setupTimer);
      this.ready = true;
      const ws = this.ws;
      setTimeout(() => { if (this.ws === ws) this.tries = 0; }, 5000);
      if (this.waiting) for (const b64 of this.talk) this.#send({ realtimeInput: { audio: { data: b64, mimeType: 'audio/pcm;rate=16000' } } });
      this.on.state('ready', { model });
      return;
    }
    const up = msg.sessionResumptionUpdate;
    if (up?.resumable && up.newHandle) this.handle = up.newHandle;
    const sc = msg.serverContent;
    if (sc) {
      if (sc.interrupted) this.on.stopAudio();
      if (sc.inputTranscription?.text) this.on.heard(sc.inputTranscription.text);
      if (sc.outputTranscription?.text) this.on.said(sc.outputTranscription.text);
      const inline = [];
      for (const p of sc.modelTurn?.parts || []) {
        if (p.inlineData?.data && !/^image/.test(p.inlineData.mimeType || '')) this.on.audio(p.inlineData.data);
        if (p.functionCall?.name) inline.push(p.functionCall);
      }
      if (inline.length) this.on.calls(inline);
    }
    if (msg.toolCall?.functionCalls?.length) this.on.calls(msg.toolCall.functionCalls);
    if (sc?.turnComplete) this.on.turn();
    if (msg.goAway) this.#swapSoon(msg.goAway.timeLeft);
  }

  /** Google is about to close this connection: move to a new one between two products, not in the middle of one. */
  #swapSoon(timeLeft) {
    const ms = Math.max(0, (parseFloat(timeLeft) || 5) * 1000 - 1500);
    const end = Date.now() + ms;
    const look = () => {
      if (this.ended || !this.ready) return;
      if (this.waiting && Date.now() < end) { this.swapTimer = setTimeout(look, 250); return; }
      const old = this.ws;
      this.ws = null; this.ready = false;
      try { old?.close(1000); } catch { /* */ }
      this.#connect();
    };
    clearTimeout(this.swapTimer);
    look();
  }
}
