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
