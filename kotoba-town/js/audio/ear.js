// The ear for practice without Gemini Live: was the learner's voice really there, and — where the browser can
// recognise speech — what did it say? The last answer is kept in memory only, so the learner can hear it next to
// the model; the next answer replaces it, and nothing is saved or sent from here.
//   'sr'    the browser's speech recognition, listening on its own (Chrome / Edge on a PC)
//   'push'  the same, started by a button (phones: the recogniser and the open microphone cannot share it)
//   'voice' no recognition (Quest, Firefox, no network): only whether a voice was heard, and for how long
//   'read'  no microphone: the learner reads aloud and says so
const HOP = 100; // ms per microphone chunk

/** Voice or not, from loudness alone: louder than the quietest moment of the last 3 s, for long enough. */
export class VoiceGate {
  /** need: ms of voice that count as an answer; quiet: ms of silence that end it. */
  constructor({ need = 500, quiet = 900 } = {}) { this.need = need; this.quiet = quiet; this.past = []; this.reset(); }

  reset() { this.voiced = 0; this.silence = 0; this.talking = false; }

  get threshold() { return Math.max(0.012, Math.min(...(this.past.length ? this.past : [0])) * 2.5 + 0.004); }

  /** One chunk (rms 0–1). → 'start' | 'end' (an answer) | 'short' (a sound, but too little) | null */
  push(rms, ms = HOP) {
    this.past.push(rms); if (this.past.length > 30) this.past.shift();
    if (rms > this.threshold) {
      this.voiced += ms; this.silence = 0;
      if (!this.talking && this.voiced >= 200) { this.talking = true; return 'start'; }
      return null;
    }
    this.silence += ms;
    if (!this.voiced || this.silence < (this.voiced >= this.need ? this.quiet : 1500)) return null;
    const enough = this.voiced >= this.need;
    const some = this.talking;
    this.reset();
    return enough ? 'end' : some ? 'short' : null;
  }
}

/** How long an answer must at least sound: about half the pace of a quick speaker, never under 0.3 s. */
export const voiceNeed = (kana) => Math.max(300, Math.min(1200, [...String(kana || '').replace(/[\s。、？！]/g, '')].length * 45));

const FATAL = new Set(['network', 'service-not-allowed', 'language-not-supported', 'audio-capture', 'not-allowed']);

export class Ear {
  constructor({ mic, log = () => {}, allowed = () => true }) {
    this.mic = mic;
    this.log = log;
    this.allowed = allowed; // may the browser's recogniser be used? (setting + network)
    this.srDead = false;
    this.on = null; // handlers while listening
    this.gate = new VoiceGate();
    this.clip = null; // Int16Array @16 kHz, the last answer
    mic.onLevel = (pcm, rms) => this._chunk(pcm, rms);
  }

  get mode() {
    if (this.mic.state !== 'on') return 'read';
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const ua = navigator.userAgent || '';
    if (!SR || this.srDead || !this.allowed() || /OculusBrowser|Quest/i.test(ua)) return 'voice';
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'push' : 'sr';
  }

  get listening() { return !!this.on; }

  /**
   * Listen for one answer. on: { partial(text), speech(guesses[]), voice({ unsure }), short(alone), mode(), idle() }
   * need/quiet: see VoiceGate. Call close() when the turn is over or while the game itself makes a sound.
   */
  open(on, { need = 500, quiet = 900, delay = 250 } = {}) {
    this.close();
    this.on = on;
    this.gate.need = need; this.gate.quiet = quiet; this.gate.reset();
    this.from = performance.now() + delay; // the end of the game's own sound is not the learner
    this.buf = []; this.keep = 3; this.loud = 0; this.spoken = false; this.guess = ''; this.clip = null;
    const mode = this.mode;
    if (mode === 'sr') this._recognise();
    else if (mode === 'push') this.mic.release(); // the recogniser needs the microphone for itself
    else if (mode === 'voice' && !this.mic.stream) this.mic.start(); // a phone gave it to the recogniser before
  }

  close() {
    this.on = null;
    clearTimeout(this.wait); clearTimeout(this.again);
    const r = this.rec; this.rec = null; this.pushed = false;
    if (r) { r.onresult = r.onerror = r.onend = r.onstart = null; try { r.abort(); } catch { /* already over */ } }
  }

  /** Phones: the learner pressed 「おして はなす」. Must run inside the press. */
  push() {
    if (!this.on || this.pushed) return;
    this.pushed = true; this.guess = '';
    this._recognise();
  }

  // ---------------------------------------------------------------- recogniser
  _recognise() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    this.rec = r;
    r.lang = 'ja-JP'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 4;
    const born = performance.now();
    const done = (guesses) => { if (this.rec !== r) return; const on = this.on; this._take(); this.close(); on?.speech(guesses); };
    r.onresult = (e) => {
      clearTimeout(this.wait);
      const res = [...e.results]; const last = res.at(-1);
      const before = res.slice(0, -1).map((x) => x[0].transcript).join('');
      this.guess = before + last[0].transcript;
      this.quick = 0; this.wordless = 0;
      if (last.isFinal) { done([...last].map((a) => before + a.transcript).filter((t) => t.trim())); return; }
      this.on?.partial(this.guess);
      this.wait = setTimeout(() => done([this.guess]), 2600); // some browsers never send the final one
    };
    r.onerror = (e) => {
      this.log('speech', e.error);
      if (!FATAL.has(e.error)) return; // no-speech / aborted: onend starts it again
      this.srDead = true;
    };
    r.onend = () => {
      if (this.rec !== r) return;
      this.rec = null;
      if (this.guess) { this.rec = r; done([this.guess]); return; }
      // it ends at once, again and again: nobody is listening on the other side
      this.quick = performance.now() - born < 700 ? (this.quick || 0) + 1 : 0;
      if (this.quick >= 3) this.srDead = true;
      if (this.srDead) { this._fallback(); return; }
      if (this.pushed) { this.pushed = false; this.on?.idle(); return; }
      this.again = setTimeout(() => { if (this.on && !this.rec) this._recognise(); }, 250);
    };
    try { r.start(); } catch (err) { this.log('speech', String(err)); this.srDead = true; this.rec = null; this._fallback(); }
  }

  /** The recogniser does not work here: go on with the microphone alone. */
  async _fallback() {
    this.pushed = false;
    const on = this.on;
    if (!this.mic.stream) await this.mic.start();
    if (this.on === on) on?.mode();
  }

  // ---------------------------------------------------------------- microphone
  _chunk(pcm, rms) {
    if (!this.on || performance.now() < this.from || this.mode === 'push') return;
    this.buf.push(pcm);
    if (!this.gate.voiced && this.buf.length > this.keep) this.buf.shift(); // a little before the first sound
    if (this.buf.length > 600) this.buf.shift(); // one minute at most
    const loud = rms > this.gate.threshold;
    const ev = this.gate.push(rms);
    if (loud) this.loud = this.buf.length;
    if (ev === 'start') { this.spoken = true; this.on.partial?.(this.guess || ''); }
    if (ev === 'short') { this.spoken = false; this.buf = []; this.on.short(this.mode === 'voice'); return; }
    if (ev !== 'end') return;
    if (this.mode === 'voice') { this._take(); const on = this.on; this.close(); on.voice({}); return; }
    // the recogniser should have said something by now; if it does not, the voice alone counts
    this._take();
    clearTimeout(this.wait);
    this.wait = setTimeout(() => {
      const on = this.on; if (!on) return;
      if (this.guess) { const g = this.guess; this.close(); on.speech([g]); return; }
      this.wordless = (this.wordless || 0) + 1;
      if (this.wordless >= 2) this.srDead = true;
      this.close(); on.voice({ unsure: true });
    }, 3200);
  }

  /** Keep what was just said, up to a little after the last loud moment. */
  _take() {
    if (!this.buf?.length || !this.spoken) return;
    const list = this.buf.slice(0, this.loud + 3);
    const out = new Int16Array(list.reduce((s, x) => s + x.length, 0));
    let at = 0; for (const x of list) { out.set(x, at); at += x.length; }
    this.clip = out; this.buf = [];
  }
}
