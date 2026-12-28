import type { Bonus, Difficulty } from '../../engine/math';

export const DIFFICULTIES: Difficulty[] = [
  { id: 'easy', label: 'Easy', steps: 24, land: 0.9 },
  { id: 'medium', label: 'Medium', steps: 20, land: 0.82 },
  { id: 'hard', label: 'Hard', steps: 15, land: 0.7 },
  { id: 'hardcore', label: 'Hardcore', steps: 10, land: 0.55 },
];

/** A cherry or a strawberry: it doubles the multiplier, and a round may bring several. */
export const BONUS: Bonus = { chance: 0.04, times: 2, many: true };

/** Cents. */
export const BET = { min: 1000, max: 100_000, step: 1000, start: 1000 };
export const START_BALANCE = 100_000_000;
export const TOP_UP = 1_000_000;

export interface Fruit {
  /** The picture is art/fruit{m}/fruit_<name>.png. */
  name: string;
  label: string;
  /** The light around it. */
  light: number;
}

export const FRUITS: Fruit[] = [
  { name: 'apple', label: 'APPLE', light: 0xff5a3a },
  { name: 'orange', label: 'ORANGE', light: 0xffa02e },
  { name: 'banana', label: 'BANANA', light: 0xffdf3d },
];

export const BONUS_FRUITS: Fruit[] = [
  { name: 'cherry', label: 'CHERRY', light: 0xff3d6e },
  { name: 'strawberry', label: 'STRAWBERRY', light: 0xff4a4a },
];

export const pickFruit = (bonus: boolean, random = Math.random): Fruit => {
  const all = bonus ? BONUS_FRUITS : FRUITS;
  return all[Math.floor(random() * all.length)]!;
};

/** Positions in the painting (1670 x 941), taken from the Figma frame. All pictures are cut from canvases of that size. */
export const SCENE = {
  width: 1670,
  height: 941,
  /** The middle of the frame in the design. */
  centerX: 835,
  /** The feet of the chests: they stand right above the controls. */
  floorY: 812,
  /** Where the cobbles begin. */
  horizonY: 642,
  /** Middle of each chest. The left one is the right one mirrored, as in the design. */
  chests: [644, 836, 1021],
  /** Top left corners of the pictures. */
  stall: { x: 18.5, y: 0 },
  lanterns: [
    { name: 'market_lantern_L', x: 216.5, y: 152, hook: { x: 269, y: 149 } },
    { name: 'market_lantern_R', x: 1119.5, y: 168, hook: { x: 1175.5, y: 165 } },
  ],
  /** Corner of the picture, and the point between the feet that the figure stands on. */
  thief: { x: 66, y: 357, feet: { x: 360, y: 800 }, hand: { x: 600, y: 455 } },
  seller: { x: 1103, y: 318, feet: { x: 1290, y: 796 } },
  /** Lamps and windows of the town that flicker. */
  lamps: [
    [573, 380, 1], [682, 405, 1], [1066, 400, 1], [1465, 465, 1.1], [105, 370, 1], [180, 385, 1.1], [1442, 355, 0.8], [1578, 318, 1],
    [140, 155, 0.9], [312, 345, 1.1], [424, 370, 1.1], [968, 235, 1], [773, 440, 0.7], [950, 425, 0.8], [1330, 415, 0.6], [1518, 195, 0.6],
  ] as [x: number, y: number, size: number][],
};

/** The chest pictures: where they begin, and the lid's hinge. Measured from the middle of the chest's feet. */
export const CHESTS = {
  mid: { body: { x: -101, y: -137 }, lid: { x: -100, y: -199, hinge: 45 }, mouth: [-92, -153, 80, -153, 92, -133, -92, -133], height: 199 },
  side: { body: { x: -104, y: -156 }, lid: { x: -105, y: -197, hinge: 41 }, mouth: [-98, -156, 72, -156, 89, -137, -81, -137], height: 197 },
};
