// Microphone in, Mimi's voice out, and two small sounds.
const bytesToB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };

/** Tells talking from background noise by loudness, following how noisy the room is. */
export class VoiceGate {
  constructor() { this.floor = 0.004; this.hang = 0; this.on = false; this.run = 0; }
  feed(level) {
    this.floor = level < this.floor ? this.floor * 0.7 + level * 0.3 : Math.min(0.03, this.floor * 1.01 + 0.00002);
    if (level > Math.max(0.01, this.floor * 3.2)) { this.run++; this.hang = 7; } else { this.run = 0; if (this.hang) this.hang--; }
    this.on = this.on ? this.hang > 0 : this.run >= 2;
    return this.on;
  }
}

export class Sound {
  constructor(url = new URL('./pcm-worklet.js', import.meta.url)) { this.url = url; this.voice = true; this.playing = []; this.at = 0; }

  /** Call from a tap, after the microphone is allowed (iPhones only let sound start then). */
  async start(stream, onPiece) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    this.ctx = new AC({ latencyHint: 'interactive' });
    await this.wake();
    await this.ctx.audioWorklet.addModule(this.url);
    this.src = this.ctx.createMediaStreamSource(stream);
    this.node = new AudioWorkletNode(this.ctx, 'pcm-pump', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    this.node.port.onmessage = (e) => onPiece(bytesToB64(new Uint8Array(e.data.buf)), e.data.level);
    this.src.connect(this.node);
    // some iPhones only run a worklet that leads to the speaker; it gives out silence
    this.node.connect(this.ctx.destination);
  }
  async wake() { if (this.ctx && this.ctx.state !== 'running') await Promise.race([this.ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); }

  stop() {
    this.hush();
    if (this.node) { this.node.port.onmessage = null; this.node.disconnect(); this.src.disconnect(); }
    this.ctx?.close().catch(() => {});
    this.ctx = this.node = this.src = null;
  }

  /** 24 kHz voice, piece after piece. */
  play(b64) {
    if (!this.voice || !this.ctx) return;
    const bin = atob(b64), n = bin.length >> 1;
    if (!n) return;
    const buf = this.ctx.createBuffer(1, n, 24000), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) { const v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8); ch[i] = (v > 32767 ? v - 65536 : v) / 32768; }
    const s = this.ctx.createBufferSource();
    s.buffer = buf; s.connect(this.ctx.destination);
    const t = Math.max(this.ctx.currentTime + 0.02, this.at);
    s.start(t);
    this.at = t + buf.duration;
    this.playing.push(s);
    s.onended = () => { this.playing = this.playing.filter((p) => p !== s); };
  }
  hush() { for (const s of this.playing) { try { s.stop(); } catch { /* over */ } } this.playing = []; this.at = 0; }

  #note(freq, at, len, vol) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime + at;
    o.type = 'sine'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 1.5, t + len * 0.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + len + 0.02);
  }
  pop() { if (this.ctx && this.voice) { this.#note(620, 0, 0.12, 0.09); this.#note(930, 0.07, 0.16, 0.07); } }
}
