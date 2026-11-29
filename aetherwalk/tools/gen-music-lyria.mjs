#!/usr/bin/env node
// tools/gen-music-lyria.mjs — Generate ultra-lightweight looping BGM tracks for WINDWALKER using Google Lyria
// (Gemini API / Lyria 3) and compress to ~48 kbps Opus OGG (~200-280 KB per loop, <1.3 MB total OST!).
//
// Usage:
//   GEMINI_API_KEY="your-key" node tools/gen-music-lyria.mjs
//
// Requirements:
//   - GEMINI_API_KEY env var (Google AI Studio / Gemini API with Lyria access)
//   - ffmpeg on PATH for ultra-lightweight Opus compression (falls back to raw audio if ffmpeg absent)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'audio');
const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

if (!apiKey) {
  console.error('Error: Please set GEMINI_API_KEY before running this script.');
  console.error('Example: GEMINI_API_KEY="AIza..." node tools/gen-music-lyria.mjs');
  process.exit(1);
}

const TRACKS = [
  {
    id: 'meadow',
    prompt: 'Breath of the Wild inspired open-world exploration instrumental, sparse delicate solo piano with airy breeze ambience, soft distant flute notes, peaceful melancholic wonder, gentle seamless loop, no vocals',
  },
  {
    id: 'village',
    prompt: 'Warm cozy fantasy village instrumental, acoustic harp, gentle wooden flute, soft lute accompaniment, peaceful sunlit countryside meadow village, seamless loop, no vocals',
  },
  {
    id: 'ride',
    prompt: 'Uplifting open-world horseback riding and paragliding adventure instrumental, flowing piano arpeggios, sweeping airy strings, light joyful wind momentum, Breath of the Wild style, seamless loop, no vocals',
  },
  {
    id: 'memory',
    prompt: 'Emotional nostalgic fantasy flashback instrumental, crystalline solo piano and soft celesta music-box chords, warm poignant strings swell, tender ancient memory, seamless loop, no vocals',
  },
  {
    id: 'combat',
    prompt: 'Agile fantasy adventure skirmish instrumental, rhythmic pizzicato strings, crisp light taiko percussion, energetic piano staccato, Zelda style dynamic battle loop, no vocals',
  },
];

fs.mkdirSync(outDir, { recursive: true });
const model = process.env.LYRIA_MODEL || 'lyria-3-clip-preview';
const manifest = { generator: `Google Lyria (${model})`, tracks: {} };

function hasFfmpeg() {
  try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; }
}
const canCompress = hasFfmpeg();

for (const tr of TRACKS) {
  console.log(`[Lyria] Generating "${tr.id}" with ${model}...`);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: tr.prompt }] }],
      generationConfig: { responseModalities: ['AUDIO'] },
    }),
  });
  if (!res.ok) {
    console.error(`[Lyria] Failed for ${tr.id}: HTTP ${res.status}`, await res.text());
    process.exit(1);
  }
  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const audioPart = parts.find((p) => p.inlineData && /^audio\//.test(p.inlineData.mimeType || ''));
  if (!audioPart) {
    console.error(`[Lyria] No audio returned for ${tr.id}:`, JSON.stringify(data).slice(0, 400));
    process.exit(1);
  }
  const rawBuf = Buffer.from(audioPart.inlineData.data, 'base64');
  const ext = (audioPart.inlineData.mimeType || '').includes('wav') ? '.wav' : '.mp3';
  const rawPath = path.join(outDir, `bgm_${tr.id}_raw${ext}`);
  fs.writeFileSync(rawPath, rawBuf);

  if (canCompress) {
    // Ultra-lightweight 48 kbps Opus OGG with smooth fade-in/out for seamless looping (~200 KB!)
    const oggName = `bgm_${tr.id}.ogg`;
    const oggPath = path.join(outDir, oggName);
    execFileSync('ffmpeg', [
      '-y', '-i', rawPath,
      '-vn', '-ac', '1', '-ar', '24000',
      '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'on',
      '-af', 'afade=t=in:st=0:d=0.8,loudnorm=I=-18:TP=-2',
      oggPath,
    ], { stdio: 'ignore' });
    fs.unlinkSync(rawPath);
    const kb = Math.round(fs.statSync(oggPath).size / 1024);
    console.log(`[Lyria] Saved lightweight ${oggName} (${kb} KB)`);
    manifest.tracks[tr.id] = oggName;
  } else {
    const finalName = `bgm_${tr.id}${ext}`;
    fs.renameSync(rawPath, path.join(outDir, finalName));
    manifest.tracks[tr.id] = finalName;
    console.log(`[Lyria] Saved ${finalName} (install ffmpeg for 48k Opus compression)`);
  }
}

fs.writeFileSync(path.join(outDir, 'tracks.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('[Lyria] Done! Wrote audio/tracks.json — WINDWALKER will now automatically play your lightweight Lyria OST.');
