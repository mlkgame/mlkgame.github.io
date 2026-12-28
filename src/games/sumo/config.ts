import type { Bonus, Difficulty } from '../../engine/math';

export const DIFFICULTIES: Difficulty[] = [
  { id: 'easy', label: 'Easy', steps: 24, land: 0.94 },
  { id: 'medium', label: 'Medium', steps: 22, land: 0.88 },
  { id: 'hard', label: 'Hard', steps: 20, land: 0.8 },
  { id: 'hardcore', label: 'Hardcore', steps: 15, land: 0.65 },
];

/** The golden house: rare, and it doubles the multiplier if it lands. */
export const BONUS: Bonus = { chance: 0.003, times: 2 };

/** Cents. */
export const BET = { min: 1000, max: 100_000, step: 1000, start: 1000 };
export const START_BALANCE = 100_000_000;
export const TOP_UP = 1_000_000;

/** Positions on scene.png (2292 x 1299), taken from the Figma frame. */
export const SCENE = {
  width: 2292,
  height: 1299,
  centerX: 1163,
  /** Ridge of the house the wrestler holds: the first dropped one lands here. */
  towerY: 375,
  /** The wrestler's palms, and the floor of the house on them. */
  handsY: 662,
  /** The wrestler's soles. */
  feetY: 901,
  /** Where the podium meets the yard. */
  podiumY: 973,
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

export interface HouseArt {
  /** The picture is art/sumo{m}/houses/house_<name>.png. */
  name: string;
  kind: 'common' | 'rare' | 'golden';
  /** Height of the picture; all of them are HOUSE_WIDTH wide. */
  height: number;
  /**
   * Where the lanterns hang, from the top left corner, and how long they are. They are pictures of their own, lantern_<name>_1 and so on,
   * with the hook in the middle of the top edge; the house is painted without them.
   */
  lanterns?: [x: number, y: number, length: number][];
  /** Top left corner of front_<name>.png, a part of the house that stands before its lanterns. */
  front?: [x: number, y: number];
  /** Painted parts that move, measured from the top left corner. */
  cloths?: [left: number, right: number, top: number, bottom: number][];
  /** Middle and bottom of the flames. */
  flames?: [x: number, bottom: number][];
}

export const HOUSE_WIDTH = 510;
/** The roof of the house below hides this much of the next one: 70 of 500 in the Figma columns. */
export const OVERLAP = 71;
/** The house in the wrestler's hands. The first dropped one stands on its roof: SCENE.towerY is its height less OVERLAP above SCENE.handsY. */
export const OWN_HOUSE = 'castle';
/** Share of the drops that bring one of the rare houses. They only look different. */
export const RARE = 0.3;

export const HOUSES: HouseArt[] = [
  { name: 'ramen', kind: 'common', height: 328.5, lanterns: [[113.5, 94.5, 83.5], [396.5, 94.5, 83.5], [435, 103, 58.5]], cloths: [[190, 352, 103, 155]] },
  { name: 'teahouse', kind: 'common', height: 315, lanterns: [[93, 117.5, 77], [427, 120.5, 67.5]], cloths: [[124, 231, 122, 181]] },
  { name: 'bamboo', kind: 'common', height: 328.5, lanterns: [[71.5, 108.5, 95]], cloths: [[207, 315, 114, 203]] },
  { name: 'garden', kind: 'rare', height: 349, cloths: [[203, 312, 175, 256]] },
  { name: 'inn', kind: 'rare', height: 369, front: [404, 232], lanterns: [[69, 170, 87], [441.5, 170, 87]], cloths: [[177, 334, 160, 234]] },
  { name: 'gate', kind: 'rare', height: 327.5, lanterns: [[161.5, 148.5, 80.5], [358, 148.5, 80.5]] },
  { name: 'tearoom', kind: 'rare', height: 327.5, lanterns: [[106.5, 140.5, 74], [256.5, 140.5, 74]], cloths: [[129, 231, 156, 209]] },
  { name: 'castle', kind: 'rare', height: 358, lanterns: [[66.5, 166.5, 117], [444, 166.5, 117]], cloths: [[185, 323, 153, 229]] },
  { name: 'sake', kind: 'rare', height: 369, lanterns: [[89, 166, 109], [421, 166, 109]], cloths: [[202, 310, 175, 255]] },
  { name: 'oni', kind: 'rare', height: 302, cloths: [[101, 168, 130, 224], [345, 412, 130, 224]], flames: [[39, 199], [472, 199]] },
  { name: 'dojo', kind: 'rare', height: 341.5, lanterns: [[122.5, 142, 70], [408, 142, 70]], cloths: [[203, 327, 163, 223]] },
  { name: 'fort', kind: 'rare', height: 313, cloths: [[104, 167, 127, 225], [343, 414, 127, 225]], flames: [[45, 199], [465, 199]] },
  { name: 'golden', kind: 'golden', height: 343.5, lanterns: [[82.5, 141.5, 78], [435.5, 141.5, 78]], cloths: [[122, 155, 154, 230], [363, 397, 154, 230]] },
];

/** The house to hang on the crane: never the same twice in a row, except for the golden one, which has no other. */
export function nextHouse(golden: boolean, last: string, random = Math.random): HouseArt {
  const kind = golden ? 'golden' : random() < RARE ? 'rare' : 'common';
  const all = HOUSES.filter((h) => h.kind === kind);
  const others = all.filter((h) => h.name !== last);
  const choice = others.length ? others : all;
  return choice[Math.floor(random() * choice.length)]!;
}

/** Houses stand where they were dropped: at most this far off the middle, and this much out of level (in radians). */
export const CROOKED = { x: 110, tilt: 0.055 };
/** And at most this far to the side of the one below. */
export const OVERHANG = 200;

/** Where a house let go at `x` comes down on one that stands at `below`, and stays. It leans to the side that sticks out. */
export function restingPlace(x: number, below: number, random = Math.random) {
  const within = (from: number, to: number, v: number) => Math.max(from, Math.min(to, v));
  const rest = within(Math.max(-CROOKED.x, below - OVERHANG), Math.min(CROOKED.x, below + OVERHANG), x);
  return { x: rest, tilt: within(-CROOKED.tilt, CROOKED.tilt, (rest - below) * 0.0002 + 0.024 * (random() * 2 - 1)) };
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
