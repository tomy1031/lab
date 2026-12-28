// js/core/weapons.js — the weapon roster and its shared geometry (pure; no three.js, no DOM).
//
// A loadout gives each hand one weapon: { left: 'blade', right: 'shield' }. The staff is two-handed:
// { left: 'staff', right: 'staff' }. The weapon in a hand decides the KIND of the notes that hand must hit:
//
//   kind     weapon     how the note is cleared
//   slash    blade      cut through it in the direction its crystal points
//   slash    staff      (two-handed) the right-hand end cuts right-coloured notes, the left-hand end left-coloured ones
//   smash    hammer     hit it hard with the hammer head (speed is the score)
//   punch    gauntlet   punch through it: straight (dir ANY), hook (dir E / W), uppercut (dir N)
//   shot     blaster    it hovers far away; pull the trigger while aiming at it at its hit time
//   guard    shield     it flies at you as a bolt; let it land on the shield face
//
// Grip space (WebXR): if you held a straight rod, −Z runs along the rod towards the thumb, +X is the back of the right
// hand (−X the back of the left hand) and +Y points back along the forearm (so −Y is the punching direction).
// Aim space (WebXR target ray): −Z is where the controller points.
// All `geom` numbers are metres in the hand's grip space unless noted.

export const NOTE_KINDS = Object.freeze(['slash', 'smash', 'punch', 'shot', 'guard']);

export const WEAPONS = Object.freeze({
  blade: {
    id: 'blade', kind: 'slash', twoHanded: false, name: '光刃', en: 'PHOTON BLADE',
    how: '刃晶の白い矢じりの向きへ斬りぬける。白い丸はどの向きでも',
    pointer: '白い矢じりの向きへ、さっとなぞって斬る。白い丸はどの向きでも',
    // the blade runs along grip −Z (tilted by settings.bladeTiltDeg about grip +X): from `start` to `start + length`
    geom: { start: 0.14, length: 1.05, radius: 0.025 },
  },
  hammer: {
    id: 'hammer', kind: 'smash', twoHanded: false, name: '戦槌', en: 'WAR HAMMER',
    how: '鉱核を思いきり叩き割る。速いほど高得点',
    pointer: '鉱核が重なる瞬間に、ねらって押す。音に合うほど高得点',
    // shaft along grip −Z (same tilt as the blade); the head is a sphere collider centred `headCenter` along it
    geom: { shaft: 0.56, headCenter: 0.56, headRadius: 0.13, headLength: 0.27 },
  },
  gauntlet: {
    id: 'gauntlet', kind: 'punch', twoHanded: false, name: '拳甲', en: 'GAUNTLET',
    how: '衝球を打ちぬく。◎はまっすぐ、→ ← はフック、↑ はアッパー',
    pointer: '衝球が重なる瞬間に、ねらって押す。矢印があっても同じ',
    // a sphere around the fist
    geom: { center: [0, -0.03, -0.02], radius: 0.12 },
  },
  blaster: {
    id: 'blaster', kind: 'shot', twoHanded: false, name: '光銃', en: 'PULSE BLASTER',
    how: '輪がちぢんで標的に重なる瞬間に、ねらってトリガー',
    pointer: '輪がちぢんで標的に重なる瞬間に、ねらって押す',
    // uses the AIM space: the beam leaves `muzzle` and travels along aim −Z
    geom: { muzzle: [0, 0, -0.2], range: 60 },
  },
  shield: {
    id: 'shield', kind: 'guard', twoHanded: false, name: '光盾', en: 'AEGIS',
    how: '飛んでくる光弾を盾の面で受ける。押し出して受けると高得点',
    pointer: '盾を動かして光弾を受ける。受ける瞬間に押すと高得点',
    // a disc in front of the knuckles: centre and outward normal in grip space (−Y = along the forearm, away from you)
    geom: { center: [0, -0.09, -0.02], normal: [0, -1, 0], radius: 0.3 },
  },
  staff: {
    id: 'staff', kind: 'slash', twoHanded: true, name: '双刃杖', en: 'TWIN STAFF',
    how: '両手でにぎる杖。右の刃で右の色、左の刃で左の色を斬る',
    pointer: '白い矢じりの向きへ、さっとなぞって斬る',
    // world space: centre C = midpoint of the two grips, axis u = from the left grip to the right grip
    // (if the hands are closer than minHands, u = the right grip's −Z). The right blade runs from C + u·handle to
    // C + u·halfLength, the left blade from C − u·handle to C − u·halfLength.
    geom: { handle: 0.4, halfLength: 1.15, radius: 0.025, minHands: 0.12 },
  },
});

export const WEAPON_IDS = Object.freeze(Object.keys(WEAPONS));
/** Weapons one hand can hold alone, in menu order. */
export const ONE_HANDED = Object.freeze(['blade', 'hammer', 'gauntlet', 'blaster', 'shield']);

/** Ready-made loadouts for the menu. */
export const LOADOUT_PRESETS = Object.freeze([
  { id: 'dual-blades', name: '双剣', en: 'DUAL BLADES', left: 'blade', right: 'blade' },
  { id: 'sword-shield', name: '剣と盾', en: 'SWORD & SHIELD', left: 'shield', right: 'blade' },
  { id: 'twin-staff', name: '双刃杖', en: 'TWIN STAFF', left: 'staff', right: 'staff' },
  { id: 'hammers', name: '双槌', en: 'TWIN HAMMERS', left: 'hammer', right: 'hammer' },
  { id: 'fists', name: '拳闘', en: 'FISTS', left: 'gauntlet', right: 'gauntlet' },
  { id: 'gunner', name: '二丁銃', en: 'TWIN BLASTERS', left: 'blaster', right: 'blaster' },
  { id: 'gun-blade', name: '銃と剣', en: 'GUN & BLADE', left: 'blaster', right: 'blade' },
  { id: 'hammer-shield', name: '槌と盾', en: 'HAMMER & SHIELD', left: 'shield', right: 'hammer' },
]);

/**
 * Make any loadout-like value valid: unknown ids become 'blade'; a staff in either hand makes both hands 'staff'.
 * @param {{left?: string, right?: string}|null|undefined} l
 * @returns {{left: string, right: string}}
 */
export function normalizeLoadout(l) {
  let left = l && WEAPONS[l.left] ? l.left : 'blade';
  let right = l && WEAPONS[l.right] ? l.right : 'blade';
  if (left === 'staff' || right === 'staff') { left = 'staff'; right = 'staff'; }
  return { left, right };
}

/** Weapon id in a hand (0 = left, 1 = right). */
export function weaponForHand(loadout, hand) { return hand === 0 ? loadout.left : loadout.right; }
/** Note kind a hand must hit with this loadout. */
export function kindForHand(loadout, hand) { return WEAPONS[weaponForHand(loadout, hand)].kind; }
/** A short stable key for a loadout, e.g. 'blade+shield'. */
export function loadoutKey(loadout) { return `${loadout.left}+${loadout.right}`; }
/** Display name: a preset's name if it matches, otherwise '光刃 ＋ 光盾'. */
export function loadoutName(loadout) {
  const p = LOADOUT_PRESETS.find((q) => q.left === loadout.left && q.right === loadout.right);
  if (p) return p.name;
  return `${WEAPONS[loadout.left].name} ＋ ${WEAPONS[loadout.right].name}`;
}
