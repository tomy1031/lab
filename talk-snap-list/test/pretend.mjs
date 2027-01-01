// A pretend Google (Gemini Live on a pretend WebSocket), a pretend microphone and a pretend camera for the app tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { nap } from './env.mjs';
import { scene } from '../js/demo.js';

export function pretend(P) {
// ---- pretend Google ----
const google = { asked: [], lines: [], modelsOk: true };
globalThis.fetch = async (url, o) => { google.asked.push(url); const good = o.headers['x-goog-api-key'] === 'good-key-123'; return { ok: good, status: good ? 200 : 400, json: async () => ({ models: ['gemini-4-live', 'gemini-live-1', 'gemini-3.8-live'].map((m) => ({ name: `models/${m}`, supportedGenerationMethods: ['bidiGenerateContent'] })) }) }; };
globalThis.WebSocket = class {
  constructor(url) { this.url = url; this.readyState = 0; this.sound = 0; this.pictures = 0; this.answers = []; this.notes = []; google.lines.push(this); setTimeout(() => { if (google.down) { this.readyState = 3; this.onclose?.({ code: 1006, reason: '' }); return; } this.readyState = 1; this.onopen?.(); }, 5); }
  send(s) {
    assert.equal(this.readyState, 1); const m = JSON.parse(s);
    if (m.setup) { this.setup = m.setup; setTimeout(() => { if (google.refuse?.(this)) return; this.tell({ setupComplete: {} }); this.tell({ sessionResumptionUpdate: { resumable: true, newHandle: `h${google.lines.length}` } }); }, 5); }
    if (m.realtimeInput?.audio) this.sound++; if (m.realtimeInput?.video) { this.pictures++; assert.equal(m.realtimeInput.video.mimeType, 'image/jpeg'); } if (m.realtimeInput?.audioStreamEnd) this.rested = true;
    if (m.realtimeInput?.text) this.notes.push(m.realtimeInput.text);
    if (m.toolResponse) this.answers.push(...m.toolResponse.functionResponses);
  }
  tell(m) { if (this.readyState === 1) this.onmessage?.({ data: new TextEncoder().encode(JSON.stringify(m)).buffer }); }
  close(code) { this.readyState = 3; this.closedByApp = true; setTimeout(() => this.onclose?.({ code: code || 1000, reason: '' }), 1); }
  drop() { this.readyState = 3; this.onclose?.({ code: 1006, reason: '' }); }
};
const G = () => google.lines.at(-1);

// ---- pretend microphone and camera ----
let mic = null, asked = null, tracks = [];
globalThis.AudioContext = class { state = 'running'; currentTime = 0; destination = {}; sampleRate = 48000; audioWorklet = { addModule: async (u) => assert.ok(fs.existsSync(new URL(u))) }; createMediaStreamSource() { return { connect() {}, disconnect() {} }; } async resume() {} async close() { mic = null; } createOscillator() { return { frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x) => x, start() {}, stop() {} }; } createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x) => x }; } createBuffer(c, n) { return { duration: n / 24000, getChannelData: () => new Float32Array(n) }; } createBufferSource() { return { connect() {}, start() {}, stop() {} }; } };
globalThis.AudioWorkletNode = class { constructor() { this.port = {}; mic = this.port; } connect() {} disconnect() {} };
const cam = createCanvas(1920, 1440), cg = cam.getContext('2d'); let showing = []; const draw = () => scene(cg, 1920, 1440, showing); draw();
let refuseCamera = true;
P.nav.mediaDevices = { getUserMedia: async (c) => { asked = c; if (refuseCamera) throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); const s = P.stream(cam); tracks = s.getTracks(); return s; } };
let loud = 0.001;
const hum = setInterval(() => mic?.onmessage?.({ data: { buf: new Int16Array(1600).buffer, level: loud } }), 25); // four times faster than life
const talk = async (bits, ms = 320) => { loud = 0.12; await nap(260); for (const b of bits) { G().tell({ serverContent: { inputTranscription: { text: b } } }); await nap(ms); } loud = 0.001; await nap(420); };
const call = (...calls) => G().tell({ toolCall: { functionCalls: calls.map(([name, args], i) => ({ id: `c${Math.random()}${i}`, name, args })) } });
const over = () => G().tell({ serverContent: { turnComplete: true } });
return { google, G, nap, talk, call, over, hum, cam: { show(...what) { showing = what; draw(); } }, get loud() { return loud; }, set loud(v) { loud = v; }, get mic() { return mic; }, get asked() { return asked; }, get tracks() { return tracks; }, set refuseCamera(v) { refuseCamera = v; } };
}
