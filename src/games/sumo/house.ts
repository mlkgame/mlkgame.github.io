import { Container, Sprite, type Texture } from 'pixi.js';
import { blob, Puppet, ramp } from '../../engine/puppet';
import { HOUSE_WIDTH, type HouseArt } from './config';

/** Something that hangs on a house and swings by itself; the angle is measured from the house. */
export interface Hanging {
  /** Where it hangs, from the middle of the floor. */
  x: number;
  y: number;
  length: number;
  turn(angle: number): void;
}

interface Point {
  x: number;
  y: number;
  /** Which lantern moves this point, and how much. */
  lantern: number;
  swing: number;
  cloth: number;
  flame: number;
}

const GRID = 10;
/** A painted lantern takes some of the wall along, so it cannot go further than this. */
const LIMIT = 0.17;

const grid = (size: number) => [...Array.from({ length: Math.ceil(size / GRID) }, (_, i) => i * GRID), size];

/** One painted house. The picture is bent, so lanterns, curtains and flames move without being cut out. */
export class PaintedHouse extends Container {
  readonly hanging: Hanging[];
  private puppet: Puppet<Point>;
  private angles: number[];
  private seed = Math.random() * 20;
  private lights: Sprite[] = [];

  constructor(readonly art: HouseArt, texture: Texture, spot: Texture) {
    super();
    const { height, lanterns = [], flames = [] } = art;
    const size = { width: HOUSE_WIDTH, height };
    this.puppet = new Puppet(texture, size, 1, grid(HOUSE_WIDTH), grid(height), (x, y) => pointOf(art, x, y));
    const { view } = this.puppet;
    view.position.set(-HOUSE_WIDTH / 2, -height);
    const glow = new Sprite({ texture: spot, anchor: 0.5, y: -height * 0.36, tint: 0xffb050, blendMode: 'add', alpha: 0.16 });
    glow.scale.set(4.2, 1.6);
    this.addChild(view, glow);
    for (const [x, bottom] of flames) {
      this.lights.push(this.addChild(new Sprite({ texture: spot, anchor: 0.5, x: x - HOUSE_WIDTH / 2, y: bottom - 22 - height, scale: 1.3, tint: 0xff8a2a, blendMode: 'add' })));
    }
    this.angles = lanterns.map(() => 0);
    this.hanging = lanterns.map(([x, top, bottom], i) => ({
      x: x - HOUSE_WIDTH / 2,
      y: top - height,
      length: bottom - top,
      turn: (angle) => (this.angles[i] = LIMIT * Math.tanh(angle / LIMIT)),
    }));
  }

  /** `wind` is 0 when nothing should move. */
  update(time: number, wind: number, still: boolean) {
    const t = time + this.seed;
    const { angles } = this;
    const lanterns = this.art.lanterns ?? [];
    this.lights.forEach((l, i) => (l.alpha = still ? 0.4 : 0.4 + 0.08 * Math.sin(t * 11 + i * 3) + 0.06 * Math.sin(t * 27.3 + i)));
    this.puppet.bend((p, to) => {
      to.x = p.x;
      to.y = p.y;
      if (p.swing) {
        const [x, top] = lanterns[p.lantern]!;
        const a = angles[p.lantern]! * p.swing;
        const dx = p.x - x;
        const dy = p.y - top;
        to.x = x + dx * Math.cos(a) - dy * Math.sin(a);
        to.y = top + dx * Math.sin(a) + dy * Math.cos(a);
      }
      if (still) return;
      if (p.cloth) to.x += p.cloth * (wind * 2.6 + 1.3 * Math.sin(t * 2.6 + p.x * 0.07 + p.y * 0.05));
      if (p.flame) {
        to.x += p.flame * (3 * Math.sin(t * 9 + p.y * 0.14) + 1.6 * Math.sin(t * 17 + p.y * 0.2) + wind * 2);
        to.y -= p.flame * (2 + 3 * Math.sin(t * 12.5));
      }
    });
  }
}

function pointOf({ lanterns = [], cloths = [], flames = [] }: HouseArt, x: number, y: number): Point {
  const point: Point = { x, y, lantern: 0, swing: 0, cloth: 0, flame: 0 };
  lanterns.forEach(([cx, top, bottom, half], i) => {
    const tall = (bottom - top) / 2;
    const swing = blob(x, y, cx, top + tall, half + 4, tall + 4, 1, 1.75);
    if (swing > point.swing) Object.assign(point, { swing, lantern: i });
  });
  for (const [left, right, top, bottom] of cloths) {
    const inside = ramp(left - 8, left + 8, x) * (1 - ramp(right - 8, right + 8, x)) * (1 - ramp(bottom, bottom + 14, y));
    point.cloth = Math.max(point.cloth, inside * Math.max(0, (y - top) / (bottom - top)));
  }
  for (const [cx, bottom] of flames) {
    point.flame = Math.max(point.flame, (1 - ramp(24, 38, Math.abs(x - cx))) * ramp(0, 46, bottom - y) * (1 - ramp(50, 70, bottom - y)));
  }
  return point;
}
