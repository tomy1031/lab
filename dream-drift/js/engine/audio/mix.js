// engine/audio/mix.js — the faders of every tune, set by tools/audio/balance.mjs (measured, not guessed). Do not edit: change lu in songs.js and run it again.
export const MIX = {
  menu: { lead: 0.657, lead2: 0.339, keys: 0.19, bass: 0.526, fig: 0.206, str: 0.117, gtr: 0.194, kickSoft: 0.401, rim: 0.428, shaker: 0.115, kick: 0.485, snare: 0.56, crash: 0.482, hat: 0.211, tamb: 0.192, calm: 1.04 },
  candy: { lead: 0.55, cla: 0.361, bass: 0.563, acc: 0.258, fig: 0.234, box: 0.236, str: 0.119, whi: 0.249, kickSoft: 0.433, brush: 0.248, wood: 0.303, snare: 0.472, kick: 0.509, hat: 0.194, sleigh: 0.167, crash: 0.482, triangle: 0.122, woodHi: 0.528, calm: 2.93 },
  forest: { lead: 0.466, mar: 0.309, mar2: 0.77, cel: 0.493, bass: 0.568, pad: 0.125, cho: 0.115, har: 0.224, cla: 0.172, kickSoft: 0.394, triangle: 0.124, shaker: 0.11, woodHi: 0.333, rim: 0.423, conga: 0.307, congaHi: 0.262, crash: 0.482, snare: 1.004, wood: 0.351, calm: 1.58 },
  coral: { lead: 0.969, gtr: 0.167, bass: 0.525, pad: 0.124, fl: 0.471, vib: 0.251, pan2: 0.29, cho: 0.11, whi: 0.198, kickSoft: 0.38, rim: 0.421, shaker: 0.096, conga: 0.29, crash: 0.476, kick: 0.443, hat: 0.263, congaHi: 0.297, triangle: 0.129, snare: 0.605, calm: 2.35 },
  galaxy: { lead: 0.67, br: 0.567, bass: 0.356, fig: 0.174, bell: 0.237, str: 0.126, hi: 0.595, cho: 0.124, tim: 0.265, stab: 0.19, kickBig: 0.467, ride: 0.147, snareBig: 0.579, swell: 0.298, hat: 0.16, hatOpen: 0.178, shaker: 0.097, crash: 0.46, clap: 0.434, tamb: 0.104, calm: 2.05 },
  angkor: { lead: 0.56, lead8: 0.332, low: 0.251, kong: 0.463, tro: 0.393, fl: 0.41, str: 0.138, horn: 0.404, bass: 0.573, run: 0.175, br: 0.395, gong: 0.611, ching: 0.167, chap: 0.267, skor: 0.375, skorSlap: 0.25, skorMid: 0.342, shaker: 0.12, kickSoft: 0.436, tamb: 0.193, kick: 0.521, calm: 0.96 },
  phnompenh: { lead: 0.472, gtr: 0.416, ron: 0.365, tro: 0.461, bass: 0.452, org2: 0.126, acc: 0.125, fig: 0.148, br: 0.223, cha: 0.292, ching: 0.172, chap: 0.263, skorMid: 0.323, snare: 0.514, skorSlap: 0.242, kick: 0.421, hat: 0.178, cowbell: 0.176, shaker: 0.104, crash: 0.482, skor: 0.398, tamb: 0.192, clap: 0.443, calm: 1.99 },
  bokor: { lead: 0.464, har: 0.253, str: 0.118, hi: 0.586, cho: 0.12, horn: 0.435, vib: 0.685, bass: 0.563, tro: 0.305, kong: 0.247, br: 0.162, gl: 0.183, kickSoft: 0.436, triangle: 0.125, shaker: 0.123, rim: 0.427, ride: 0.107, crash: 0.487, kick: 0.478, snare: 0.627, skorMid: 0.345, tamb: 0.192, skor: 0.444, calm: 1.41 },
  battambang: { lead: 0.48, ron: 0.368, cha: 0.216, pic: 0.229, bass: 0.47, acc: 0.171, fl: 0.467, run: 0.141, whi: 0.222, brush: 0.166, wood: 0.294, snare: 0.304, skorSlap: 0.271, kick: 0.472, rim: 0.414, shaker: 0.16, crash: 0.487, hat: 0.256, skorMid: 0.306, tamb: 0.182, chap: 0.265, skor: 0.424, calm: 1.69 },
  result: { lead: 0.863, cla: 0.405, keys: 0.195, bass: 0.554, gl: 0.351, str: 0.113, kickSoft: 0.44, brush: 0.255, hat: 0.264, woodHi: 0.334, wood: 0.353 },
  comet: { lead: 0.746, gl: 0.21, fig: 0.153, bass: 0.372, br: 0.218, kickBig: 0.473, clap: 0.434, hatOpen: 0.17, tamb: 0.105 },
  jFinal: { br: 0.7, br2: 0.47, gl: 0.286, tim: 0.245, snare: 0.271, kick: 0.411, crash: 0.459 },
  jWin: { br: 0.632, br2: 0.47, gl: 0.303, str: 0.212, bass: 0.469, tim: 0.299, snare: 0.382, kick: 0.487, crash: 0.438, tamb: 0.157 },
  jGood: { br: 0.666, br2: 0.463, gl: 0.365, str: 0.213, bass: 0.482, snare: 0.533, kick: 0.425, tamb: 0.19 },
  jOk: { bass: 0.451, cla: 0.446, piz: 0.282, wood: 0.351, brush: 0.297 },
};
