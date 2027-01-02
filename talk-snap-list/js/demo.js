// Practice mode (?demo): a drawn camera picture and a pretend Gemini, so anyone can see how the app works
// with no key, no camera and no microphone. The list part is the real one. Nothing leaves the phone.

const SCRIPT = {
  en: [
    { show: ['clip'], say: 'Okay, strawberry hair clip, pink with little pearls on it, there’s three of them.', calls: [['add_item', { name: 'strawberry hair clip', features: ['pink with little pearls on it'], quantity: 3 }]] },
    { show: ['mug'], then: ['plate'], say: 'Blue mug with a big handle, two. And a cat plate, kinda small, for snacks.', calls: [['add_item', { name: 'blue mug', features: ['big handle'], quantity: 2 }], ['add_item', { name: 'cat plate', features: ['kinda small', 'for snacks'], quantity: 1 }]] },
    { show: ['plate'], say: 'No wait, four plates.', calls: [['change_item', { quantity: 4 }]] },
    { show: ['candle'], say: 'Vanilla candle, in a glass jar with a wooden lid, smells like cookies.', calls: [['add_item', { name: 'vanilla candle', features: ['in a glass jar with a wooden lid', 'smells like cookies'], quantity: 1 }]] },
  ],
  ja: [
    { show: ['clip'], say: 'えっと、いちごのヘアクリップ、ピンクで小さいパールがついてて、3つあります。', calls: [['add_item', { name: 'いちごのヘアクリップ', features: ['ピンクで小さいパールがついてて'], quantity: 3 }]] },
    { show: ['mug'], then: ['plate'], say: '青いマグカップ、取っ手が大きい、2個。あと猫のお皿、ちょっと小さめ、おやつ用。', calls: [['add_item', { name: '青いマグカップ', features: ['取っ手が大きい'], quantity: 2 }], ['add_item', { name: '猫のお皿', features: ['ちょっと小さめ', 'おやつ用'], quantity: 1 }]] },
    { show: ['plate'], say: 'あ、ちがう、お皿は4まい。', calls: [['change_item', { quantity: 4 }]] },
    { show: ['candle'], say: 'バニラのキャンドル、ガラスのびんで、木のふたつき。クッキーのにおいがする。', calls: [['add_item', { name: 'バニラのキャンドル', features: ['ガラスのびんで、木のふたつき', 'クッキーのにおいがする'], quantity: 1 }]] },
  ],
};

const DRAW = {
  clip(g) {
    g.fillStyle = '#d8dde6'; rr(g, -150, 30, 300, 34, 17); g.fillStyle = '#ff8fb0';
    g.beginPath(); g.moveTo(0, 110); g.bezierCurveTo(-130, 30, -130, -90, 0, -70); g.bezierCurveTo(130, -90, 130, 30, 0, 110); g.fill();
    g.fillStyle = '#6fbf73'; for (const a of [-0.9, -0.3, 0.3, 0.9]) { g.save(); g.translate(0, -66); g.rotate(a); g.beginPath(); g.ellipse(0, -22, 13, 32, 0, 0, 7); g.fill(); g.restore(); }
    for (const [x, y] of [[-52, -22], [-8, -30], [42, -20], [-34, 16], [12, 8], [52, 18], [-10, 52], [24, 46]]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); g.fillStyle = '#f0e3ea'; g.beginPath(); g.arc(x + 2, y + 3, 6, 0, 7); g.fill(); }
  },
  mug(g) {
    g.strokeStyle = '#3d78b8'; g.lineWidth = 26; g.beginPath(); g.arc(104, 6, 56, -1.5, 1.5); g.stroke();
    g.fillStyle = '#4f93d8'; rr(g, -118, -100, 220, 220, 34); g.fillStyle = '#77b1ea'; rr(g, -98, -80, 34, 170, 17);
    g.fillStyle = '#35679e'; g.beginPath(); g.ellipse(-8, -98, 110, 22, 0, 0, 7); g.fill(); g.fillStyle = '#7b4a35'; g.beginPath(); g.ellipse(-8, -94, 92, 15, 0, 0, 7); g.fill();
  },
  plate(g) {
    g.fillStyle = '#fffdf8'; g.beginPath(); g.ellipse(0, 0, 176, 166, 0, 0, 7); g.fill(); g.strokeStyle = '#f0c987'; g.lineWidth = 9; g.beginPath(); g.ellipse(0, 0, 150, 141, 0, 0, 7); g.stroke();
    g.fillStyle = '#4a3b46'; g.beginPath(); g.moveTo(-74, -20); g.lineTo(-66, -96); g.lineTo(-20, -62); g.lineTo(20, -62); g.lineTo(66, -96); g.lineTo(74, -20); g.closePath(); g.fill(); g.beginPath(); g.ellipse(0, 12, 82, 70, 0, 0, 7); g.fill();
    g.fillStyle = '#ffd76e'; for (const x of [-32, 32]) { g.beginPath(); g.ellipse(x, 2, 15, 18, 0, 0, 7); g.fill(); } g.fillStyle = '#2b2129'; for (const x of [-32, 32]) { g.beginPath(); g.ellipse(x, 2, 5, 15, 0, 0, 7); g.fill(); }
    g.fillStyle = '#ff9ab4'; g.beginPath(); g.moveTo(-9, 28); g.lineTo(9, 28); g.lineTo(0, 38); g.fill();
  },
  candle(g) {
    g.fillStyle = 'rgba(255,255,255,.75)'; rr(g, -98, -70, 196, 200, 28); g.fillStyle = '#fff2cf'; rr(g, -84, -20, 168, 138, 20); g.fillStyle = '#c68f5a'; rr(g, -106, -106, 212, 42, 14); g.fillStyle = '#b27c49'; rr(g, -106, -84, 212, 8, 4);
    g.fillStyle = '#fff'; rr(g, -58, 14, 116, 74, 12); g.fillStyle = '#8a5a3a'; g.font = '700 27px sans-serif'; g.textAlign = 'center'; g.fillText('VANILLA', 0, 61, 104);
  },
};
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); }

export function scene(g, w, h, show, time = 0) {
  g.fillStyle = '#e9cfae'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(150,100,55,.16)'; for (let y = 18; y < h; y += 62) g.fillRect(0, y, w, 5);
  g.fillStyle = 'rgba(120,80,50,.16)';
  const n = show.length;
  show.forEach((s, i) => {
    const x = w * ((i + 0.5) / n), y = h * 0.47, k = (Math.min(w / n, h) / 470) * (1 + Math.sin(time / 900 + i) * 0.006);
    g.save(); g.translate(x + Math.sin(time / 700) * 1.5, y + 128 * k); g.beginPath(); g.ellipse(0, 0, 165 * k, 26 * k, 0, 0, 7); g.fill(); g.restore();
    g.save(); g.translate(x + Math.sin(time / 700) * 1.5, y); g.scale(k, k); DRAW[s]?.(g); g.restore();
  });
}

export function demoDeps(settings) {
  let show = [], talking = false, on = null;

  const getMedia = async () => {
    const c = document.createElement('canvas');
    c.width = 1280; c.height = 960;
    const g = c.getContext('2d'), from = performance.now();
    scene(g, 1280, 960, show);
    const stream = c.captureStream(15);
    const timer = setInterval(() => { if (stream.getVideoTracks()[0]?.readyState === 'ended') clearInterval(timer); else scene(g, 1280, 960, show, performance.now() - from); }, 66);
    return stream;
  };

  const makeSound = () => ({ voice: true, async start(_s, onPiece) { this.timer = setInterval(() => onPiece('AAAA', talking ? 0.1 + Math.random() * 0.06 : 0.001), 100); }, stop() { clearInterval(this.timer); talking = false; }, play() {}, hush() {}, pop() {}, wake() {} });

  class PretendGemini {
    constructor() { this.readyState = 0; setTimeout(() => { this.readyState = 1; this.onopen?.(); }, 300); }
    #tell(msg) { if (this.readyState === 1) this.onmessage?.({ data: JSON.stringify(msg) }); }
    send(text) {
      const m = JSON.parse(text);
      if (m.setup) { setTimeout(() => { this.#tell({ setupComplete: {} }); this.#play(); }, 500); }
      const r = m.toolResponse?.functionResponses;
      if (r) for (const f of r) if (f.response.item_id) this.last = f.response.item_id;
    }
    close() { this.readyState = 3; talking = false; }
    async #play() {
      const nap = (ms) => new Promise((r) => setTimeout(r, ms));
      const me = (on = this);
      const alive = () => this.readyState === 1 && on === me;
      for (const [i, line] of SCRIPT[settings.get('talk')].entries()) {
        show = line.show;
        await nap(i ? 2300 : 900);
        if (!alive()) return;
        talking = true;
        const bits = line.say.match(/.{1,7}/gu);
        for (const [n, bit] of bits.entries()) { if (line.then && n === bits.length >> 1) show = line.then; await nap(210); if (!alive()) return; this.#tell({ serverContent: { inputTranscription: { text: bit } } }); }
        talking = false;
        await nap(900);
        if (!alive()) return;
        this.#tell({ toolCall: { functionCalls: line.calls.map(([name, args], n) => ({ id: `d${i}${n}`, name, args: name === 'change_item' ? { item_id: this.last, ...args } : args })) } });
        await nap(300);
        this.#tell({ serverContent: { turnComplete: true } });
      }
    }
  }
  return { getMedia, makeSound, WebSocketImpl: PretendGemini };
}
