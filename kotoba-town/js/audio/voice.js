// Voices for the learner's own line: the browser's Japanese voice as the model, and the learner's last answer
// played back. The people of the town talk through Sound's speakers; these two turn the town down while they play.
export class LineVoice {
  constructor(sound, settings) {
    this.sound = sound;
    this.settings = settings;
    this.now = null; // { kind: 'model' | 'mine', stop }
    // Chrome fills the list a moment later; asking once starts that
    try { window.speechSynthesis?.getVoices(); window.speechSynthesis?.addEventListener?.('voiceschanged', () => { this._ja = undefined; }); } catch { /* none here */ }
  }

  /** The Japanese voice, or null. Voices that live on a server are skipped without a network. */
  get ja() {
    if (this.settings.noSynth || !window.speechSynthesis) return null;
    if (this._ja === undefined || this._ja === null || this._net !== navigator.onLine) {
      this._net = navigator.onLine;
      const all = (window.speechSynthesis.getVoices?.() || []).filter((v) => /^ja/i.test(v.lang || '') && (v.localService || navigator.onLine !== false));
      this._ja = all.find((v) => /natural|google|nanami|kyoko|o-?ren|siri/i.test(v.name)) || all[0] || null;
    }
    return this._ja;
  }

  get playing() { return this.now?.kind || null; }

  /** Say a line as the model. Resolves when it ends; false when there is no voice for it. */
  say(textJa, { slow = false } = {}) {
    const busy = this.playing === 'model';
    this.stop();
    const voice = this.ja;
    if (!voice || !textJa) return Promise.resolve(false);
    const syn = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(textJa);
    u.voice = voice; u.lang = 'ja-JP'; u.volume = 0.9;
    u.rate = (this.settings.rate || 1) * (slow ? 0.6 : 0.95); // as fast as the town's own synthesised lines
    const most = ([...textJa].length * 0.22 / u.rate + 3) * 1000;
    return this._play('model', (done) => {
      const guard = setTimeout(done, most); // some browsers forget to say it is over
      u.onend = u.onerror = () => { clearTimeout(guard); done(); };
      this.utterance = u; // Chrome drops one that nobody holds
      const go = setTimeout(() => syn.speak(u), busy ? 90 : 0); // right after a cancel() Chrome may swallow it
      return () => { clearTimeout(guard); clearTimeout(go); u.onend = u.onerror = null; syn.cancel(); };
    });
  }

  /** The learner's own voice (Int16 @16 kHz), brought to about the loudness of the town's voices. */
  mine(pcm) {
    this.stop();
    const c = this.sound.ctx;
    if (!c || !pcm?.length) return Promise.resolve(false);
    const buffer = c.createBuffer(1, pcm.length, 16000);
    const f = buffer.getChannelData(0);
    let sum = 0; let n = 0; let peak = 0.01;
    for (let i = 0; i < pcm.length; i++) { const v = f[i] = pcm[i] / 32768; const a = Math.abs(v); if (a > peak) peak = a; if (a > 0.01) { sum += v * v; n++; } }
    const g = c.createGain(); g.gain.value = Math.min(8, 0.95 / peak, 0.13 / Math.max(0.004, Math.sqrt(sum / (n || 1))));
    const s = c.createBufferSource(); s.buffer = buffer;
    s.connect(g).connect(this.sound.voiceBus);
    return this._play('mine', (done) => { s.onended = done; s.start(); return () => { s.onended = null; try { s.stop(); } catch { /* over */ } g.disconnect(); }; });
  }

  _play(kind, start) {
    return new Promise((resolve) => {
      const me = { kind };
      this.now = me;
      this.sound.duck(true);
      const over = (ok) => { if (this.now === me) { this.now = null; this.sound.duck(false); } this.onChange?.(); resolve(ok); };
      const cancel = start(() => over(true));
      me.stop = () => { cancel(); over(false); };
      this.onChange?.();
    });
  }

  stop() { this.now?.stop(); }
}
