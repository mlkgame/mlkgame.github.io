import type { Difficulty } from '../../engine/math';

export const DIFFICULTIES: Difficulty[] = [
  { id: 'easy', label: 'Easy', steps: 24, land: 0.94 },
  { id: 'medium', label: 'Medium', steps: 22, land: 0.88 },
  { id: 'hard', label: 'Hard', steps: 20, land: 0.8 },
  { id: 'hardcore', label: 'Hardcore', steps: 15, land: 0.65 },
];

/** Cents. */
export const BETS = [100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
export const START_BET = 1000;
export const START_BALANCE = 100_000_000;
export const TOP_UP = 1_000_000;

/** Positions on scene.png (2094 x 1149). Update together with the final artwork. */
export const SCENE = {
  width: 2094,
  height: 1149,
  centerX: 1045.5,
  /** Ridge of the house the wrestler holds: the first dropped house stands here. */
  towerY: 468,
  /** Floor of the house in the wrestler's hands. Drawn separately once the "sumo" layer exists. */
  handsY: 716,
  /** Height one landed house adds. */
  floor: 251,
  fires: [
    { x: 418, y: 745, size: 1 },
    { x: 622, y: 805, size: 0.6 },
    { x: 1472, y: 808, size: 0.6 },
  ],
  lanterns: [
    { x: 1673, y: 505, size: 1 },
    { x: 1944, y: 410, size: 0.8 },
    { x: 855, y: 605, size: 0.5 },
    { x: 1238, y: 605, size: 0.5 },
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
  { name: 'castle_flag', swing: swing(682, 484, 0.02) },
  { name: 'yard' },
  { name: 'flag_small_L', swing: swing(703, 730, 0.03) },
  { name: 'flag_small_R', swing: swing(1398, 730, 0.03) },
  { name: 'flag_podium_L', swing: swing(789, 815, 0.03) },
  { name: 'flag_podium_R', swing: swing(1305, 815, 0.03) },
  { name: 'fire_small_L' },
  { name: 'fire_small_R' },
  { name: 'podium' },
  { name: 'sumo' },
  { name: 'building_R' },
  { name: 'lantern_big', swing: swing(1673, 402, 0.05) },
  { name: 'lantern_small', swing: swing(1944, 325, 0.05) },
  { name: 'samurai' },
  { name: 'flag_big', swing: swing(470, 520, 0.025) },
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
