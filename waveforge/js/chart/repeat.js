// js/chart/repeat.js — the same music gets the same moves (pure). Finds the bars whose sounds come back (a repeated bar,
// a chorus that returns) and pairs each sound of such a bar with the sound in the same slot of its source bar ("twin").
// select.js then prefers the twins of chosen notes and gives them the same hand; write.js gives them the same lane and
// direction wherever the flow rules allow it. Detection is tolerant: two hearings of one phrase rarely give exactly the
// same onsets, so bars are compared by a weighted overlap of their quantised rhythm (16th slot × sound type, lead notes
// by pitch class), with the neighbouring bars as context, never by an exact hash.

const MATCH = 0.75;        // least similarity of two bars to count as a repeat
const CONTEXT = 0.35;      // weight of the neighbouring bars when choosing between several matching sources
const MIN_WEIGHT = 2;      // a bar with less in it than this is not worth matching (a lone hit matches everything)
const MEL_W = 2;           // a lead note weighs more than a drum hit: it tells phrases with one groove apart

/** Type bits of a candidate: which sounds it stands for. */
export function typeMask(c) {
  return (c.kick ? 1 : 0) | (c.snare ? 2 : 0) | (c.hat ? 4 : 0) | (c.perc ? 8 : 0) | (c.mi >= 0 ? 16 : 0) | (c.src === 'beat' ? 32 : 0);
}

/** Weighted overlap (0..1) of two token maps. */
function overlap(A, B) {
  if (!A || !B) return 0;
  let i = 0, u = 0;
  for (const [k, w] of A) { u += w; const v = B.get(k); if (v !== undefined) i += Math.min(w, v); }
  for (const [k, w] of B) { const v = A.get(k); u += v === undefined ? w : Math.max(0, w - v); }
  return u > 0 ? i / u : 0;
}

/**
 * Find the repeats.
 * @param {object} tl   timeline from prepare()
 * @returns {{srcBar: Int32Array, twin: Int32Array, sim: Float32Array}} srcBar[bar] = earlier bar it repeats (−1 none);
 *   twin[candidate index] = index of the candidate in the same slot of the source bar (−1 none); sim[bar] its similarity
 */
export function findRepeats(tl) {
  const { cands, mel, starts } = tl, nb = starts.length;
  const srcBar = new Int32Array(nb).fill(-1), sim = new Float32Array(nb), twin = new Int32Array(cands.length).fill(-1);
  // signatures from the detected sounds (tiers 0–1); the grid fillers only follow them
  const sig = new Array(nb).fill(null), weight = new Float32Array(nb), byBar = new Array(nb).fill(null);
  cands.forEach((c, i) => { c.ci = i; });
  const put = (b, k, w) => { const m = sig[b]; m.set(k, Math.max(m.get(k) || 0, w)); };
  cands.forEach((c, i) => {
    const b = c.bar;
    if (b < 0 || b >= nb) return;
    (byBar[b] || (byBar[b] = [])).push(i);
    if (c.tier > 1 || c.src === 'beat') return;
    if (!sig[b]) sig[b] = new Map();
    const q = Math.round(c.slot / 3);
    for (const ty of ['kick', 'snare', 'hat', 'perc']) if (c[ty]) put(b, ty[0] + q, 1);
    if (c.mi >= 0) put(b, 'm' + q + ':' + (((Math.round(mel[c.mi].pitch) % 12) + 12) % 12), MEL_W);
  });
  for (let b = 0; b < nb; b++) if (sig[b]) for (const w of sig[b].values()) weight[b] += w;
  const S = (a, b) => (a < 0 || b < 0 || a >= nb || b >= nb ? 0 : overlap(sig[a], sig[b]));
  for (let b = 1; b < nb; b++) {
    if (weight[b] < MIN_WEIGHT) continue;
    let best = -1, bestScore = -1, bestSim = 0;
    for (let o = 0; o < b; o++) {
      if (weight[o] < MIN_WEIGHT || Math.abs(weight[o] - weight[b]) > (1 - MATCH) * 2 * Math.max(weight[o], weight[b])) continue;
      const s = S(b, o);
      if (s < MATCH) continue;
      const score = s + CONTEXT * (S(b - 1, o - 1) + S(b + 1, o + 1));
      if (score > bestScore + 1e-9) { best = o; bestScore = score; bestSim = s; }
    }
    if (best < 0) continue;
    srcBar[b] = best; sim[b] = bestSim;
    // pair the sounds by slot: the same slot (12ths of a beat) or one off, with a sound type in common
    const src = byBar[best] || [];
    for (const i of byBar[b] || []) {
      const c = cands[i], mk = typeMask(c);
      let pick = -1, pd = 2;
      for (const j of src) {
        const d = Math.abs(cands[j].slot - c.slot);
        if (d < pd && (typeMask(cands[j]) & mk)) { pick = j; pd = d; }
      }
      twin[i] = pick;
    }
  }
  return { srcBar, twin, sim };
}
