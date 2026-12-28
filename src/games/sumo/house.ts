import { Container, Sprite, type Texture } from 'pixi.js';
import { Puppet } from '../../engine/puppet';
import { ramp } from '../../engine/ramp';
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
  cloth: number;
  flame: number;
}

const GRID = 10;
/** Lanterns bump into the eaves: they get close to this angle but never past it. */
const LIMIT = 0.75;

const grid = (size: number) => [...Array.from({ length: Math.ceil(size / GRID) }, (_, i) => i * GRID), size];

/** One painted house. Lanterns hang on it as pictures of their own; curtains and flames move by bending the painting. */
export class PaintedHouse extends Container {
  readonly hanging: Hanging[];
  private puppet: Puppet<Point>;
  private seed = Math.random() * 20;
  private lights: Sprite[] = [];

  /** `picture` finds a texture by its name. */
  constructor(readonly art: HouseArt, picture: (name: string) => Texture, spot: Texture) {
    super();
    const { name, height, lanterns = [], flames = [], front } = art;
    const size = { width: HOUSE_WIDTH, height };
    this.puppet = new Puppet(picture(`house_${name}`), size, 1, grid(HOUSE_WIDTH), grid(height), (x, y) => pointOf(art, x, y));
    const { view } = this.puppet;
    view.position.set(-HOUSE_WIDTH / 2, -height);
    const glow = new Sprite({ texture: spot, anchor: 0.5, y: -height * 0.36, tint: 0xffb050, blendMode: 'add', alpha: 0.16 });
    glow.scale.set(4.2, 1.6);
    this.addChild(view);
    this.hanging = lanterns.map(([left, top, length], i) => {
      const x = left - HOUSE_WIDTH / 2;
      const y = top - height;
      const sprite = this.addChild(new Sprite({ texture: picture(`lantern_${name}_${i + 1}`), anchor: { x: 0.5, y: 0 }, x, y }));
      return { x, y, length, turn: (angle) => (sprite.rotation = LIMIT * Math.tanh(angle / LIMIT)) };
    });
    if (front) this.addChild(new Sprite({ texture: picture(`front_${name}`), x: front[0] - HOUSE_WIDTH / 2, y: front[1] - height }));
    this.addChild(glow);
    for (const [x, bottom] of flames) {
      this.lights.push(this.addChild(new Sprite({ texture: spot, anchor: 0.5, x: x - HOUSE_WIDTH / 2, y: bottom - 22 - height, scale: 1.3, tint: 0xff8a2a, blendMode: 'add' })));
    }
  }

  /** `wind` is 0 when nothing should move. */
  update(time: number, wind: number, still: boolean) {
    const t = time + this.seed;
    this.lights.forEach((l, i) => (l.alpha = still ? 0.4 : 0.4 + 0.08 * Math.sin(t * 11 + i * 3) + 0.06 * Math.sin(t * 27.3 + i)));
    this.puppet.bend((p, to) => {
      to.x = p.x;
      to.y = p.y;
      if (still) return;
      if (p.cloth) to.x += p.cloth * (wind * 2.6 + 1.3 * Math.sin(t * 2.6 + p.x * 0.07 + p.y * 0.05));
      if (p.flame) {
        to.x += p.flame * (3 * Math.sin(t * 9 + p.y * 0.14) + 1.6 * Math.sin(t * 17 + p.y * 0.2) + wind * 2);
        to.y -= p.flame * (2 + 3 * Math.sin(t * 12.5));
      }
    });
  }
}

function pointOf({ cloths = [], flames = [] }: HouseArt, x: number, y: number): Point {
  const point: Point = { x, y, cloth: 0, flame: 0 };
  for (const [left, right, top, bottom] of cloths) {
    // The sides of the curtain stay put, or the wall next to it would move along.
    const inside = ramp(left, left + 14, x) * (1 - ramp(right - 14, right, x)) * (1 - ramp(bottom, bottom + 10, y));
    point.cloth = Math.max(point.cloth, inside * Math.max(0, (y - top) / (bottom - top)));
  }
  for (const [cx, bottom] of flames) {
    point.flame = Math.max(point.flame, (1 - ramp(24, 38, Math.abs(x - cx))) * ramp(0, 46, bottom - y) * (1 - ramp(50, 70, bottom - y)));
  }
  return point;
}
