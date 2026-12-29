// js/data/kit.js — 拍を 書く ための 小さな 道具（blocks・qigong・pilates・calm で 共通）。拍の 書き方は blocks.js の はじめに
export const say = (s, p, t = 5) => ({ s, p, t });
export const REST = { i: 4, o: 6 }, FLOW = { i: 4.5, o: 6 };
export const on = (x, ...b) => (x ? b : []);
/** とどまる 呼吸。長い ときは、ひと呼吸 以上 あけて ひとことを そえる（毎回は 言わない） */
export const hold = (c, n, at = {}, o = {}) => { const cue = o.cue || 0, a = {}; for (const k in at) if (at[k] && +k < n && +k >= cue) a[k] = at[k]; for (let i = Math.max(1, cue); i < n; i += 3) if (!a[i] && !a[i - 1]) a[i] = c.word(); return { b: n, ...REST, cue, at: a, ...(o.i ? { i: o.i, o: o.o } : {}) }; };
/** 息に 合わせて うごく 呼吸。最後の 一回だけ 知らせる */
export const flow = (n, cue, pi, po, at = {}, r = FLOW) => { const a = {}; for (const k in at) if (at[k] && +k >= cue && +k < n - 1) a[k] = at[k]; if (n > cue) a[n - 1] = 'last'; return { b: n, ...r, cue, pi, po, at: a }; };
