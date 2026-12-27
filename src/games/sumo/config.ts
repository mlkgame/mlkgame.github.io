import type { Difficulty } from '../../engine/math';

export const DIFFICULTIES: Difficulty[] = [
  { id: 'easy', label: 'Easy', steps: 24, land: 0.94 },
  { id: 'medium', label: 'Medium', steps: 22, land: 0.88 },
  { id: 'hard', label: 'Hard', steps: 20, land: 0.8 },
  { id: 'hardcore', label: 'Hardcore', steps: 15, land: 0.65 },
];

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
  towerY: 414,
  /** Floor of the house in the wrestler's hands. */
  handsY: 662,
  /** The wrestler's soles. */
  feetY: 901,
  /** Top left corner and width of sumo.png. */
  sumo: { x: 962, y: 603.4, width: 399 },
  /** Top left corner and width of panda.png, and where his feet touch the ledge. */
  panda: { x: 1640, y: 560, width: 220, feet: [{ x: 1704, y: 881 }, { x: 1783, y: 890 }] },
  /** Height one landed house adds. */
  floor: 251,
  fires: [
    { x: 537, y: 748, size: 1 },
    { x: 741, y: 805, size: 0.6 },
    { x: 1592, y: 805, size: 0.6 },
  ],
  lanterns: [
    { x: 1793, y: 505, size: 1 },
    { x: 2125, y: 842, size: 0.7 },
  ],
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
  { name: 'tree' },
  { name: 'branch', swing: swing(150, 200, 0.012) },
];

/** Where the loose parts hang on a house, measured from the middle of its floor. */
export const HOUSE = {
  lanterns: [
    { x: -189, y: -156.5 },
    { x: 192, y: -156.5 },
  ],
  cloth: { x: 3, y: -177 },
};
