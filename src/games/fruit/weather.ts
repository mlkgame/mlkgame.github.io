import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { SCENE } from './config';

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** How bright the sky is, so many seconds after the strike. Two pulses and no more: a flicker any faster is bad for the eyes. */
function level(age: number) {
  if (age < 0.05) return age / 0.05;
  if (age < 0.16) return 1 - 0.75 * ((age - 0.05) / 0.11);
  if (age < 0.42) return 0.25;
  if (age < 0.47) return 0.25 + 0.6 * ((age - 0.42) / 0.05);
  return Math.max(0, 0.85 * (1 - (age - 0.47) / 0.75)) ** 2;
}

/** A thunderstorm behind the town. Lives in the painting, in its units. */
export class Weather extends Container {
  private sky: Sprite;
  private bolt = new Graphics();
  private town: Sprite;
  private age = 99;
  private next = 3.5;
  /** The light that reaches everything else, 0 to 1. */
  light = 0;
  /** Told when lightning strikes. */
  onStrike?: () => void;

  /** `sky` is white where the painting shows the sky, and clear elsewhere. */
  constructor(sky: Texture, spot: Texture) {
    super();
    this.sky = new Sprite({ texture: sky, tint: 0x7f9dff, blendMode: 'add', alpha: 0 });
    const mask = new Sprite({ texture: sky });
    this.bolt.mask = mask;
    this.town = new Sprite({ texture: spot, anchor: 0.5, y: 190, tint: 0x5a78ff, blendMode: 'add', alpha: 0 });
    this.town.width = 1500;
    this.town.height = 760;
    this.addChild(this.sky, mask, this.bolt, this.town);
  }

  strike() {
    this.age = 0;
    this.next = rand(6, 13);
    // More often where the stall does not hide the sky.
    const x = Math.random() < 0.65 ? rand(1130, SCENE.width - 20) : rand(260, 1130);
    this.town.x = x;
    this.draw(x);
    this.onStrike?.();
  }

  private draw(from: number) {
    const { bolt } = this;
    bolt.clear();
    const line = (x: number, y: number, to: number, drift: number, width: number) => {
      const points = [x, y];
      while (y < to) {
        y += rand(12, 30);
        x += rand(-24, 24) + drift;
        points.push(x, y);
        if (width > 2.5 && Math.random() < 0.24) line(x, y, y + rand(50, 120), rand(-16, 16), width * 0.45);
      }
      const path = (w: number, color: number, alpha: number) => {
        bolt.moveTo(points[0]!, points[1]!);
        for (let i = 2; i < points.length; i += 2) bolt.lineTo(points[i]!, points[i + 1]!);
        bolt.stroke({ width: w, color, alpha, join: 'round', cap: 'round' });
      };
      path(width * 5, 0x6f8cff, 0.28);
      path(width * 2.2, 0xa9bcff, 0.6);
      path(width, 0xffffff, 1);
    };
    line(from, -12, 320, rand(-7, 7), 4);
  }

  update(dt: number) {
    this.age += dt;
    this.next -= dt;
    if (this.next < 0) this.strike();
    const now = dt ? level(this.age) : 0;
    this.light = now;
    this.sky.alpha = now * 0.62;
    this.town.alpha = now * 0.5;
    this.bolt.alpha = Math.min(1, now * 1.5);
  }
}
