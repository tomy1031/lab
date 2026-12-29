// js/data/poses_pilates.js — ピラティスの ポーズ。書き方は js/rig.js、R = 使う人の 右
import { register, kit } from './poses.js';
const { legs, arms, kneelLegs, palmsDown, crossLegs, fours, lieBent, sit } = kit;
const along = arms((s) => ({ w: [s * .25, .05, -.03], e: [s, -.1, .2], f: [s * .08, 0, 1], n: [0, -1, 0], g: .1 }));
const lieLong = { ...lieBent, ...along };
// ── あおむけ
const bridge = { ...lieLong, hp: [0, .335, -.035], hr: [-123, 0, 0], bk: [4, 0, 0], nk: [32, 0, 0], ...along };
const behindHead = arms((s) => ({ w: ['head', s * .085, .055, -.095], e: [s, .1, .05], el: 1, f: [-s, .35, .05], n: [0, .1, 1], hl: 1, g: .2 }));
const curl = { hr: [-85, 0, 0], bk: [34, 0, 0], arch: -12, nk: [30, 0, 0] };
const headDown = { ...lieBent, ...behindHead };
const chestUp = { ...lieBent, ...curl, ...behindHead };
const tableLegs = legs((s) => ({ a: [s * .085, .475, .43], k: [0, 1, -.1], f: [0, .05, 1], n: [0, -1, .05] }));
const lieTab = { ...lieLong, ...tableLegs };
const hundA = { ...lieTab, ...curl, ...arms((s) => ({ w: ['sh', s * .075, .02, .425], e: [s, -.2, -.1], f: [0, .02, 1], n: [0, -1, 0], g: .03 })) };
const hundB = { ...hundA, ...arms((s) => ({ w: ['sh', s * .075, -.055, .42], e: [s, -.2, -.1], f: [0, -.1, 1], n: [0, -1, -.1], g: .03 })) };
const tabCurl = { ...lieTab, ...curl, ...arms((s) => ({ w: ['knee' + (s > 0 ? 'R' : 'L'), s * .045, -.03, .10], e: [s, -.4, 0], f: [-s * .2, .1, 1], n: [-s, 0, 0], g: .2 })) };
const singleR = { ...tabCurl, lR: { a: [.075, .395, .27], k: [.02, 1, -.55], f: [0, -.35, 1], n: [0, -1, -.35] }, lL: { a: [-.075, .54, .655], k: [0, 1, -.3], f: [0, .52, .85], n: [0, -.85, .52] }, aR: { w: ['shinR', .055, .035, .045], e: [1, -.3, 0], f: [-.45, .1, .8], n: [-.9, -.2, -.2], g: .35 }, aL: { w: ['kneeR', -.055, .02, .065], e: [-1, -.35, 0], f: [.8, .15, .5], n: [.4, -.5, -.6], g: .35 } };
const up = (x, y, z) => ({ ...lieLong, lR: { a: [x, y, z], k: [.05, .25, -1], f: [0, 1, .16], n: [0, -.16, 1] } });
const legUpR = up(.09, .885, .10), circAR = up(-.03, .87, .20), circBR = up(.09, .87, .06), circCR = up(.21, .855, .20), circDR = up(.09, .80, .36);
// ── すわる
const kneeUp = legs((s) => ({ a: [s * .09, .101, .455], k: [s * .06, 1, .15], f: [s * .08, 0, 1] }));
const front = arms((s) => ({ w: ['sh', s * .012, -.015, .42], e: [s * .8, -.5, 0], f: [0, .03, 1], n: [-s * .3, -1, 0], g: .06 }));
const sitKnees = { hp: [0, .135, 0], hr: [0, 0, 0], ...kneeUp, ...front };
const sitRoll = { ...sitKnees, hp: [0, .128, 0], hr: [-46, 0, 0], bk: [44, 0, 0], arch: -8, nk: [16, 0, 0], ...front };
const wide = arms((s) => ({ w: ['ch', s * .55, .085, .0], e: [0, -.2, -1], el: 1, f: [s, .02, 0], n: [0, -1, 0], hl: 1, g: .06 }));
const sitWide = { ...sit, hr: [0, 0, 0], ...crossLegs, ...wide };
const sitTurnR = { ...sitWide, bk: [-1, 0, 44], nk: [0, 0, 10] };
// ── 横向き（体の 右が 下）
const low = { a: [.05, .062, .785], k: [1, 0, .05], f: [.42, 0, .9], n: [-.9, 0, .42] };
const sideR = { hp: [0, .168, 0], hr: [-90, 88, 0], bk: [0, -4, 0], nk: [4, 15, 0], lR: low, lL: { a: [.05, .235, .785], k: [1, .02, .05], f: [.42, .02, .9], n: [-.9, 0, .42] }, aR: { w: ['sh', .02, -.05, -.425], e: [.6, -.3, .2], f: [.05, 0, -1], n: [0, -1, 0], g: .16 }, aL: { w: [.285, .055, -.275], e: [-.1, 1, .5], f: [.35, 0, -1], n: [0, -1, 0], g: .1 } };
const sideUpR = { ...sideR, hr: [-90, 86, 0], lL: { a: [.03, .60, .64], k: [1, .02, .05], f: [.42, .55, .72], n: [-.9, .2, .35] } };
// ── よつんばい
const birdR = { ...fours, hr: [84, 0, 0], bk: [-2, 0, 0], nk: [-8, 0, 0], aR: { w: ['sh', .015, .02, .425], e: [.5, -1, 0], f: [0, .02, 1], n: [-1, -.1, 0], g: .04 }, lL: { a: [-.085, .455, -1.03], k: [0, -1, 0], f: [0, -.18, -1], n: [0, 1, -.18] } };
const plank = { ...fours, hp: [0, .285, -.235], hr: [60, 0, 0], bk: [2, 0, 0], nk: [-8, 0, 0], ...legs((s) => ({ a: [s * .085, .085, -.965], k: [0, -1, .15], f: [0, -.55, -1], n: [0, 1, -.55] })), ...arms(palmsDown) };
// ── うつぶせ（頭は 手まえ）
const proneLegs = legs((s) => ({ a: [s * .09, .064, -.905], k: [0, -1, 0], f: [0, -.12, -1], n: [0, 1, -.12] }));
const flat = { hp: [0, .118, -.115], hr: [89, 0, 0], bk: [0, 0, 0], nk: [-4, 0, 0], ...proneLegs };
const prone = { ...flat, ...arms((s) => ({ w: [s * .125, .055, .485], e: [s, .05, -.1], f: [-s, 0, .25], n: [0, -1, 0], g: .1 })) };
const pressDown = arms((s) => ({ w: [s * .195, .055, .19], e: [s * .35, .5, -1], f: [s * .05, 0, 1], n: [0, -1, 0], g: .04 }));
const proneSet = { ...flat, nk: [-6, 0, 0], ...pressDown };
const swan = { ...flat, hr: [87, 0, 0], bk: [-34, 0, 0], arch: 9, nk: [-16, 0, 0], ...pressDown };
const proneLong = { ...flat, nk: [-4, 0, 0], ...arms((s) => ({ w: [s * .13, .058, .70], e: [s, .1, 0], f: [0, 0, 1], n: [0, -1, 0], g: .06 })) };
const swimR = { ...proneLong, bk: [-10, 0, 0], arch: 4, nk: [-10, 0, 0], aR: { w: [.115, .215, .70], e: [1, -.2, 0], f: [0, .15, 1], n: [-.4, -1, .1], g: .04 }, lL: { a: [-.09, .235, -.885], k: [0, -1, 0], f: [0, .02, -1], n: [0, 1, 0] } };
const child = { ...fours, hp: [0, .255, -.545], hr: [88, 0, 0], bk: [26, 0, 0], nk: [-22, 0, 0], ...kneelLegs, ...arms((s) => ({ w: [s * .14, .055, .30], e: [s, .2, 0], f: [0, 0, 1], n: [0, -1, 0], g: .1 })) };

register({ lieLong, pBridge: bridge, lieHands: headDown, lieCurl: chestUp, lieTab, lieHundA: hundA, lieHundB: hundB, lieTabCurl: tabCurl, sitKnees, sitRoll, sitWide, plank, prone, proneSet, proneSwan: swan, proneLong, child }, { lieSingle: singleR, lieLegUp: legUpR, lieCircA: circAR, lieCircB: circBR, lieCircC: circCR, lieCircD: circDR, sitTurn: sitTurnR, onSide: sideR, onSideUp: sideUpR, bird: birdR, proneSwim: swimR });
