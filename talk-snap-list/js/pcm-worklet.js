// Microphone → 16 kHz, 16-bit pieces of 0.1 s, with how loud each piece was. Runs on the sound thread.
class PcmPump extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / 16000;
    this.out = new Int16Array(1600);
    this.n = 0; this.sum = 0; this.count = 0; this.pos = 0; this.power = 0;
  }
  process(inputs) {
    const x = inputs[0] && inputs[0][0];
    if (!x) return true;
    for (let i = 0; i < x.length; i++) {
      // the mean of the samples that fall into one output sample (keeps hiss from folding into the voice)
      this.sum += x[i]; this.count++; this.pos++;
      if (this.pos >= this.step) {
        this.pos -= this.step;
        const v = Math.max(-1, Math.min(1, this.sum / this.count));
        this.sum = 0; this.count = 0;
        this.power += v * v;
        this.out[this.n++] = v < 0 ? v * 0x8000 : v * 0x7fff;
        if (this.n === 1600) {
          const buf = this.out.slice().buffer;
          this.port.postMessage({ buf, level: Math.sqrt(this.power / 1600) }, [buf]);
          this.n = 0; this.power = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('pcm-pump', PcmPump);
