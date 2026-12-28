import type { Bonus, Difficulty } from '../../engine/math';

export const DIFFICULTIES: Difficulty[] = [
  { id: 'easy', label: 'Easy', steps: 24, land: 0.94 },
  { id: 'medium', label: 'Medium', steps: 22, land: 0.88 },
  { id: 'hard', label: 'Hard', steps: 20, land: 0.8 },
  { id: 'hardcore', label: 'Hardcore', steps: 15, land: 0.65 },
];

/** The golden house: rare, and it doubles the multiplier if it lands. */
export const BONUS: Bonus = { chance: 0.02, times: 2 };

/** Cents. */
export const BET = { min: 1000, max: 100_000, step: 1000, start: 1000 };
export const START_BALANCE = 100_000_000;
export const TOP_UP = 1_000_000;

/** Positions on scene.png (2292 x 1299), taken from the Figma frame. */
export const SCENE = {
  width: 2292,
  height: 1299,
  centerX: 1163,
  /** Ridge of the house the wrestler holds: the first dropped house stands here. */
  towerY: 443,
  /** Floor of the house in the wrestler's hands. */
  handsY: 662,
  /** The wrestler's soles. */
  feetY: 901,
  /** Top left corner and width of sumo.png. */
  sumo: { x: 962, y: 603.4, width: 399 },
  /** Top left corner and width of panda.png, and where his feet touch the ledge. */
  panda: { x: 1640, y: 560, width: 220, feet: [{ x: 1704, y: 881 }, { x: 1783, y: 890 }] },
  /** Height the lowest of the houses adds. */
  floor: 231,
  fires: [
    { x: 537, y: 748, size: 1 },
    { x: 741, y: 805, size: 0.6 },
    { x: 1592, y: 805, size: 0.6 },
    { x: 2121, y: 768, size: 0.95 },
  ],
  lanterns: [{ x: 1793, y: 505, size: 1 }],
};

export interface Layer {
  /** PNG name without the extension. */
  name: string;
  /** Hanging things swing in the wind around this point. */
  swing?: { x: number; y: number; angle: number };
}

const swing = (x: number, y: number, angle: number) => ({ x, y, angle });

/**
 * The scene from back to front. Every PNG has the full scene canvas, so a layer needs no coordinates.
 * Files are optional: until "yard" arrives the flat scene.png stays underneath.
 */
export const LAYERS: Layer[] = [
  { name: 'sky' },
  { name: 'fuji' },
  { name: 'castle' },
  { name: 'castle_flag', swing: swing(800, 484, 0.02) },
  { name: 'yard' },
  { name: 'flag_small_L', swing: swing(822, 727, 0.03) },
  { name: 'flag_small_R', swing: swing(1518, 727, 0.03) },
  { name: 'flag_podium_L', swing: swing(908, 813, 0.03) },
  { name: 'flag_podium_R', swing: swing(1423, 813, 0.03) },
  { name: 'fire_small_L' },
  { name: 'fire_small_R' },
  { name: 'podium' },
  { name: 'building_R' },
  { name: 'lantern_big', swing: swing(1791, 423, 0.1) },
  { name: 'flag_big', swing: swing(583, 522, 0.025) },
  { name: 'fire_big' },
  { name: 'fire_big_R' },
  { name: 'tree' },
  { name: 'branch', swing: swing(150, 200, 0.012) },
];

/** Where the loose parts hang on the wrestler's own house, measured from the middle of its floor. */
export const HOUSE = {
  lanterns: [
    { x: -189, y: -156.5 },
    { x: 192, y: -156.5 },
  ],
  cloth: { x: 3, y: -177 },
};

export interface HouseArt {
  /** The picture is art/sumo{m}/houses/house_<name>.png. */
  name: string;
  kind: 'common' | 'rare' | 'golden';
  /** Height of the picture; all of them are HOUSE_WIDTH wide. */
  height: number;
  /** Painted parts that move, measured from the top left corner. Lanterns: middle, hook, bottom, half the width. */
  lanterns?: [x: number, top: number, bottom: number, half: number][];
  cloths?: [left: number, right: number, top: number, bottom: number][];
  /** Middle and bottom of the flames. */
  flames?: [x: number, bottom: number][];
}

export const HOUSE_WIDTH = 510;
/** The roof of the house below hides this much of the next one: 70 of 500 in the Figma columns. */
export const OVERLAP = 71;
/** Share of the drops that bring one of the rare houses. They only look different. */
export const RARE = 0.3;

export const HOUSES: HouseArt[] = [
  { name: 'ramen', kind: 'common', height: 328.5, lanterns: [[113, 100, 176, 22], [397, 100, 176, 22], [435, 105, 160, 14]], cloths: [[190, 352, 103, 155]] },
  { name: 'teahouse', kind: 'common', height: 315, lanterns: [[93, 124, 193, 20], [426, 124, 193, 17]], cloths: [[124, 231, 122, 181]] },
  { name: 'bamboo', kind: 'common', height: 328.5, lanterns: [[71, 117, 204, 25]], cloths: [[207, 315, 114, 203]] },
  { name: 'garden', kind: 'rare', height: 349, cloths: [[203, 312, 175, 256]] },
  { name: 'inn', kind: 'rare', height: 369, lanterns: [[68, 170, 257, 23], [442, 170, 257, 23]], cloths: [[177, 334, 160, 234]] },
  { name: 'gate', kind: 'rare', height: 327.5, lanterns: [[161, 142, 226, 19], [358, 142, 226, 19]] },
  { name: 'tearoom', kind: 'rare', height: 327.5, lanterns: [[106, 142, 213, 17], [257, 142, 213, 17]], cloths: [[129, 231, 156, 209]] },
  { name: 'castle', kind: 'rare', height: 358, lanterns: [[67, 170, 284, 33], [444, 170, 284, 33]], cloths: [[185, 323, 153, 229]] },
  { name: 'sake', kind: 'rare', height: 369, lanterns: [[88, 167, 274, 34], [421, 167, 274, 34]], cloths: [[202, 310, 175, 255]] },
  { name: 'oni', kind: 'rare', height: 302, cloths: [[101, 168, 130, 224], [345, 412, 130, 224]], flames: [[39, 199], [472, 199]] },
  { name: 'dojo', kind: 'rare', height: 341.5, lanterns: [[122, 148, 212, 20], [407, 148, 212, 20]], cloths: [[203, 327, 163, 223]] },
  { name: 'fort', kind: 'rare', height: 313, cloths: [[104, 167, 127, 225], [343, 414, 127, 225]], flames: [[45, 199], [465, 199]] },
  { name: 'golden', kind: 'golden', height: 343.5, lanterns: [[81, 150, 219, 22], [436, 150, 219, 22]], cloths: [[122, 155, 154, 230], [363, 397, 154, 230]] },
];

/** The house to hang on the crane: never the same twice in a row, except for the golden one, which has no other. */
export function nextHouse(golden: boolean, last: string, random = Math.random): HouseArt {
  const kind = golden ? 'golden' : random() < RARE ? 'rare' : 'common';
  const all = HOUSES.filter((h) => h.kind === kind);
  const others = all.filter((h) => h.name !== last);
  const choice = others.length ? others : all;
  return choice[Math.floor(random() * choice.length)]!;
}

/** Houses never stand quite true: at most this far off the middle, and this much out of level (in radians). */
export const CROOKED = { x: 46, tilt: 0.055 };

/** Where a house let go at `x` comes to rest on one that stands at `below`. It leans to the side that sticks out. */
export function restingPlace(x: number, below: number, random = Math.random) {
  const within = (limit: number, v: number) => Math.max(-limit, Math.min(limit, v));
  const either = () => random() * 2 - 1;
  const rest = within(CROOKED.x, x * 0.55 + 16 * either());
  return { x: rest, tilt: within(CROOKED.tilt, (rest - below) * 0.0005 + 0.038 * either()) };
}

/**
 * Some landings all but fail before they hold. Only for the eye: the drop has been decided.
 * Every calm landing adds this much to the chance of the next one, so it comes about once in seven and never stays away for long.
 */
export const CLOSE_CALL = 0.05;

/**
 * sky_long.png, the painted sky above the yard: it is as wide as the scene, and its bottom melts into the top of scene.png.
 */
export const SKY = { top: -5079, bottom: 80 };

/**
 * What the air is like on the way up, by how far the camera has climbed (a floor is about 260, the painting ends at about 5550).
 * Each spell fades in from the first number to the second and out from the third to the fourth.
 */
export const TIERS = {
  snow: [900, 1700, 4800, 5500],
  storm: [1900, 2700, 4200, 4900],
  space: [4700, 5600, Infinity, Infinity],
} as const;
