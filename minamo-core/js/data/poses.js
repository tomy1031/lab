// js/data/poses.js — ポーズの データ（書き方は js/rig.js）。R = 使う人の 右（+X）。左右の ある ポーズは R だけ 書き、L は 鏡で 作る。
import { mirror } from './mirror.js';
const S = (x) => [x, -x];   // R, L
const both = (f) => ({ R: f(1), L: f(-1) });
const legs = (f) => { const o = both(f); return { lR: o.R, lL: o.L }; }, arms = (f) => { const o = both(f); return { aR: o.R, aL: o.L }; };

const footFlat = (s, x = .085, z = -.03) => ({ a: [s * x, .101, z], k: [s * .08, 0, 1], f: [s * .1, 0, 1] });
const standLegs = legs((s) => footFlat(s));
const hang = (s) => ({ w: ['sh', s * .085, -.42, .015], e: [s * .35, 0, -1], f: [s * .1, -1, .08], n: [-s, 0, .1], g: .3 });
const palmsFwd = (s) => ({ w: ['sh', s * .13, -.41, .02], e: [s * .4, 0, -1], f: [s * .25, -1, 0], n: [-s * .25, 0, 1], g: .16 });
const pray = (s) => ({ w: ['ch', s * .016, -.05, .195], e: [s, -.45, -.05], el: 1, f: [0, 1, .22], n: [-s, 0, 0], hl: 1, g: 0 });
const waist = (s) => ({ w: ['hip', s * .165, .075, .045], e: [s, 0, -.75], f: [-s * .35, -.55, .75], n: [-s, .1, -.3], g: .25 });
const tee = (s) => ({ w: ['sh', s * .43, .005, .0], e: [0, -.25, -1], f: [s, 0, 0], n: [0, -1, .1], g: .08 });
const up = (s) => ({ w: ['ch', s * .15, .565, .01], e: [s, 0, -.35], el: 1, f: [s * .06, 1, 0], n: [-s * .75, 0, .65], hl: 1, g: .06 });
const armDownL = { w: ['sh', -.1, -.42, .02], e: [-.35, 0, -1], f: [-.1, -1, .08], n: [1, 0, .1], g: .3 };

// ── 立つ
const stand = { hp: [0, .905, 0], ...standLegs, ...arms(hang) };
const mountain = { ...stand, bk: [-1, 0, 0], ...arms(palmsFwd) };
const teeStand = { ...stand, ...arms(tee) };
const armsUp = { ...stand, bk: [-4, 0, 0], nk: [-12, 0, 0], ...arms(up) };
const sideR = { ...stand, hp: [.045, .903, 0], hr: [0, -4, 0], bk: [0, -30, 0], nk: [0, -12, 0], aR: { ...up(1), w: ['ch', .03, .575, .02], f: [-.18, 1, 0], n: [-1, 0, .2] }, aL: waist(-1) };
const fold = { ...stand, hp: [0, .80, -.17], hr: [52, 0, 0], bk: [4, 0, 0], nk: [-30, 0, 0], ...arms((s) => ({ w: ['knee' + (s > 0 ? 'R' : 'L'), s * .012, .075, .035], e: [s * .75, 0, -.5], f: [s * .12, -.72, .7], n: [0, -.6, -.75], g: .25 })) };
const chair = { ...stand, hp: [0, .735, -.19], hr: [30, 0, 0], bk: [-3, 0, 0], nk: [-20, 0, 0], ...arms((s) => ({ w: ['sh', s * .02, .03, .42], e: [s, -.6, 0], f: [0, .08, 1], n: [-s, 0, 0], g: .1 })) };
const wideLegs = { lR: { a: [.5, .101, -.03], k: [.9, 0, .5], f: [1, 0, .08] }, lL: { a: [-.53, .101, -.03], k: [-.2, 0, 1], f: [-.05, 0, 1] } };
const wideR = { ...stand, hp: [-.015, .772, 0], ...wideLegs, ...arms(waist), step: 1 };
const warriorR = { ...stand, hp: [.10, .685, 0], ...wideLegs, nk: [0, 0, 68], ...arms(tee) };
const treeLegs = { lL: { a: [-.055, .101, -.03], k: [-.05, 0, 1], f: [-.06, 0, 1] }, lR: { a: [.022, .205, .012], k: [1, 0, .30], f: [.50, -.82, .26], n: [-.80, -.46, -.1], t: 34 } };
const treeR = { ...stand, hp: [-.06, .905, 0], ...treeLegs, ...arms(waist) };
const treePrayR = { ...treeR, ...arms(pray) };
const standPray = { ...stand, nk: [6, 0, 0], ...arms(pray) };
const hello = { ...stand, nk: [0, 5, 0], aR: { w: ['sh', .15, .09, .2], e: [.8, -1, -.1], f: [.12, 1, .05], n: [0, 0, 1], g: .06 }, aL: armDownL };

// ── すわる（あぐら）
const crossLegs = { lR: { a: [-.135, .062, .235], k: [1, .10, .42], f: [-.9, -.12, .35], n: [-.25, -.62, -.72] }, lL: { a: [.115, .058, .335], k: [-1, .10, .42], f: [.92, -.1, .3], n: [.25, -.62, -.72] } };
const onKnee = (s) => ({ w: ['knee' + (s > 0 ? 'R' : 'L'), -s * .055, .062, -.045], e: [s * .7, -.35, -.75], f: [s * .55, -.28, .8], n: [0, -1, -.1], g: .3 });
const sit = { hp: [0, .135, 0], hr: [2, 0, 0], ...crossLegs, ...arms(onKnee) };
const neckR = { ...sit, nk: [0, 34, 0], bk: [0, 2, 0] };
const shoulderUp = { ...sit, ...arms((s) => ({ ...onKnee(s), su: 20, sb: -8 })) };
const shoulderBack = { ...sit, arch: 5, ...arms((s) => ({ ...onKnee(s), su: 8, sb: 20 })) };
const floorBy = (s) => ({ w: [s * .30, .055, -.02], e: [s, .1, -.8], f: [s * .75, 0, .65], n: [0, -1, 0], g: .12 });
const reachR = { ...sit, aR: up(1), aL: floorBy(-1) };
const sideSitR = { ...sit, hp: [.015, .137, 0], bk: [0, -34, 0], nk: [0, -10, 0], aR: { ...up(1), w: ['ch', .02, .57, .02], f: [-.22, 1, 0], n: [-1, 0, .15] }, aL: { w: [-.40, .055, .0], e: [-1, .1, -.8], f: [-.85, 0, .5], n: [0, -1, 0], g: .12 } };
const twistR = { ...sit, bk: [-3, 0, 42], nk: [0, 0, 42], aL: { w: ['kneeR', -.075, .062, .015], e: [-.3, -.6, .7], f: [.95, -.18, .25], n: [0, -1, 0], g: .3 }, aR: { w: [.125, .06, -.235], e: [.8, 0, -.7], f: [.55, 0, -.85], n: [0, -1, 0], g: .1 } };
const twistSetR = { ...twistR, bk: [-1, 0, 16], nk: [0, 0, 8] };
const sitPray = { ...sit, nk: [8, 0, 0], ...arms(pray) };
const sitUp = { ...sit, ...arms(up), nk: [-8, 0, 0] };

// ── 床
const kneelLegs = legs((s) => ({ a: [s * .085, .06, -.66], k: [s * .02, -.35, 1], f: [0, -.08, -1], n: [0, 1, -.08] }));
const kneel = { hp: [0, .452, -.25], ...kneelLegs, ...arms((s) => ({ ...hang(s), w: ['sh', s * .05, -.33, .16], f: [0, -.8, .6], n: [-s * .3, -.5, -.8] })) };
const palmsDown = (s) => ({ w: [s * .125, .062, .15], e: [s * .7, .1, -.75], f: [s * .1, 0, 1], n: [0, -1, 0], g: .02 });
const fours = { hp: [0, .447, -.255], hr: [82, 0, 0], bk: [3, 0, 0], nk: [-10, 0, 0], ...kneelLegs, ...arms(palmsDown) };
const cow = { ...fours, hp: [0, .437, -.24], hr: [96, 0, 0], bk: [-30, 0, 0], arch: 6, nk: [-34, 0, 0] };
const cat = { ...fours, hp: [0, .447, -.25], hr: [58, 0, 0], bk: [62, 0, 0], nk: [40, 0, 0] };
const flyLegs = legs((s) => ({ a: [s * .045, .066, .335], k: [s, .06, .28], f: [-s * .10, .06, 1], n: [-s, -.08, 0] }));
const holdFeet = (s) => ({ w: [s * .075, .125, .355], e: [s, -.1, -.4], f: [-s * .55, -.62, .55], n: [-s * .75, -.5, -.3], g: .45 });
const fly = { hp: [0, .135, 0], hr: [6, 0, 0], ...flyLegs, ...arms(holdFeet) };
const flyFold = { ...fly, hp: [0, .137, .005], hr: [20, 0, 0], bk: [26, 0, 0], nk: [8, 0, 0] };
const longLegs = legs((s) => ({ a: [s * .085, .082, .715], k: [s * .15, 1, 0], f: [s * .12, 1, .22], n: [0, -.15, 1] }));
const longSit = { hp: [0, .135, 0], hr: [2, 0, 0], ...longLegs, ...arms((s) => ({ w: [s * .105, .235, .20], e: [s * .7, -.2, -.7], f: [0, -.25, 1], n: [0, -1, -.2], g: .25 })) };
const longFold = { ...longSit, hp: [0, .137, .0], hr: [26, 0, 0], bk: [32, 0, 0], nk: [12, 0, 0], ...arms((s) => ({ w: ['shin' + (s > 0 ? 'R' : 'L'), s * .012, .055, .02], e: [s * .8, .2, -.3], f: [0, -.25, 1], n: [0, -1, -.2], g: .3 })) };
const leanBack = { hp: [0, .125, 0], hr: [-38, 0, 0], bk: [14, 0, 0], nk: [12, 0, 0], ...legs((s) => ({ a: [s * .095, .101, .44], k: [s * .08, 1, .2], f: [s * .1, 0, 1] })), ...arms((s) => ({ w: [s * .24, .055, -.30], e: [s * .5, .1, -1], f: [s * .5, 0, .8], n: [0, -1, 0], g: .1 })) };
const lieBent = { hp: [0, .105, 0], hr: [-88, 0, 0], bk: [2, 0, 0], nk: [6, 0, 0], ...legs((s) => ({ a: [s * .10, .101, .36], k: [s * .08, 1, .1], f: [s * .1, 0, 1] })), ...arms((s) => ({ w: [s * .27, .05, -.05], e: [s, -.1, .2], f: [s * .25, 0, 1], n: [0, -1, 0], g: .2 })) };
const hugKnees = { ...lieBent, hr: [-82, 0, 0], ...legs((s) => ({ a: [s * .06, .40, .15], k: [s * .12, .6, -1], f: [s * .05, .35, 1], n: [0, -1, .35] })), ...arms((s) => ({ w: ['knee' + (s > 0 ? 'R' : 'L'), s * .012, .035, .085], e: [s, -.25, .1], f: [-s * .85, .15, .1], n: [0, -.55, -.8], g: .5 })) };
const rest = { ...lieBent, hr: [-90, 0, 0], ...legs((s) => ({ a: [s * .165, .058, .795], k: [s * .35, 1, 0], f: [s * .62, .78, .28], n: [0, -.3, 1] })), ...arms((s) => ({ w: [s * .36, .052, -.09], e: [s, -.3, 0], f: [s * .45, 0, 1], n: [0, 1, .1], g: .34 })) };

// ── つなぎ：立つ ⇄ ひざ立ち
const onOwnKnee = (s) => ({ w: ['kneeR', s * .035, .068, .01 - s * .02], e: [s, -.2, -.5], f: [-s * .2, -.35, 1], n: [0, -1, -.15], g: .28 });
const halfKneelR = { hp: [0, .462, -.235], hr: [6, 0, 0], bk: [4, 0, 0], lR: { a: [.10, .101, .175], k: [.12, .5, 1], f: [.08, 0, 1] }, lL: kneelLegs.lL, ...arms(onOwnKnee), step: 1 };
const riseR = { hp: [0, .690, -.15], hr: [30, 0, 0], bk: [8, 0, 0], nk: [-20, 0, 0], lR: { a: [.10, .101, .12], k: [.1, .3, 1], f: [.08, 0, 1] }, lL: { a: [-.085, .150, -.50], k: [-.04, -.1, 1], f: [-.04, -.66, .75], t: 50 }, ...arms(onOwnKnee), step: 1 };
const upright = { ...stand, step: 1 };

// ── ランジ（後ろの ひざは 床）
const lungeSetR = { ...halfKneelR, hp: [0, .462, -.215], hr: [2, 0, 0], bk: [0, 0, 0], lR: { a: [.10, .101, .40], k: [.10, .8, 1], f: [.08, 0, 1] } };
const lungeR = { ...lungeSetR, hp: [0, .358, -.03], hr: [6, 0, 0], bk: [-8, 0, 0], nk: [-4, 0, 0] };

// ── 寝て ねじる
const lieTee = { ...lieBent, ...arms((s) => ({ w: ['sh', s * .42, -.045, .06], e: [0, -.2, 1], f: [s, 0, .1], n: [0, 1, 0], g: .2 })) };
const lieTwistR = { ...lieTee, hp: [-.03, .135, 0], hr: [-88, 58, 0], bk: [2, 0, -56], nk: [6, 0, -16], lR: { a: [.10, .062, .36], k: [1, .02, .12], f: [.55, -.05, .8], n: [-.55, -.45, .5] }, lL: { a: [.06, .150, .385], k: [1, .32, .12], f: [.60, -.12, .8], n: [-.5, -.45, .55] } };
const lieSideR = { hp: [.02, .175, 0], hr: [-88, 82, 0], bk: [10, 0, 0], nk: [10, -8, 0], lR: { a: [.16, .062, .34], k: [1, 0, .15], f: [.55, -.05, .8], n: [-.5, -.5, .5] }, lL: { a: [.20, .185, .34], k: [1, .10, .15], f: [.6, -.12, .8], n: [-.5, -.5, .5] }, aR: { w: [.42, .055, -.62], e: [0, -.3, 1], f: [.7, 0, -.7], n: [0, -1, 0], g: .2 }, aL: { w: [.36, .055, -.30], e: [0, 1, .2], f: [1, 0, -.1], n: [0, -1, 0], g: .1 } };
const pushUpR = { hp: [.0, .135, 0], hr: [-22, 26, 34], bk: [14, 6, 0], nk: [0, -14, 0], lR: { a: [.02, .062, .30], k: [1, .06, .25], f: [-.2, -.1, 1], n: [-.4, -.6, .3] }, lL: { a: [.16, .075, .37], k: [.6, .7, .35], f: [.5, -.1, .85], n: [-.4, -.8, .2] }, aR: { w: [.40, .055, -.20], e: [.4, .1, -1], f: [.8, 0, -.4], n: [0, -1, 0], g: .1 }, aL: { w: [.27, .055, .06], e: [-.2, .4, 1], f: [1, 0, .2], n: [0, -1, 0], g: .1 } };

const R = { side: sideR, wide: wideR, warrior: warriorR, tree: treeR, treePray: treePrayR, neck: neckR, reach: reachR, sideSit: sideSitR, twistSet: twistSetR, twist: twistR, halfKneel: halfKneelR, rise: riseR, lungeSet: lungeSetR, lunge: lungeR, lieTwist: lieTwistR, lieSide: lieSideR, pushUp: pushUpR };
export const POSES = { stand, mountain, tee: teeStand, armsUp, fold, chair, standPray, hello, sit, shoulderUp, shoulderBack, sitPray, sitUp, kneel, fours, cow, cat, fly, flyFold, longSit, longFold, leanBack, lieBent, hugKnees, rest, upright, lieTee };
/** ほかの 種目の ポーズを 足す。plain: そのまま、sided: R を 書いて L は 鏡 */
export function register(plain, sided = {}) { Object.assign(POSES, plain); for (const [n, p] of Object.entries(sided)) { POSES[n + 'R'] = p; POSES[n + 'L'] = mirror(p); } }
register({}, R);
export const kit = { both, legs, arms, footFlat, standLegs, hang, palmsFwd, pray, waist, tee, up, floorBy, kneelLegs, palmsDown, crossLegs, onKnee, stand, mountain, armsUp, sit, kneel, fours, lieBent, lieTee, longSit, rest };
