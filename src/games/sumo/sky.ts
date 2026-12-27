import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { Particles } from '../../engine/particles';
import { ramp, rampSum } from '../../engine/puppet';
import { gradient, streak } from '../../engine/textures';
import { SCENE, SKY, TIERS } from './config';

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** The part of the world on the screen, in scene units. */
export interface View {
  left: number;
  top: number;
  width: number;
  height: number;
}

type Spell = readonly [number, number, number, number];
const spell = ([start, full, fade, end]: Spell, rise: number) => ramp(start, full, rise) * (end === Infinity ? 1 : 1 - ramp(fade, end, rise));

/** Space is drawn by code: it begins behind the top of the painting and goes on to here. */
const BOTTOM = SKY.top + 420;
const TOP = -12000;
/**
 * The painting is taller than most towers. Once the yard is out of sight its clouds go by faster than the tower grows,
 * and up in space, where everything is far away, slower again.
 */
const FAST = { gain: 1.6, over: 600 };
const SLOW = { loss: 2.3, from: 2450, over: 800 };
/** The height at which something sits in the middle of the view once the camera has risen by `rise`. */
const middle = (rise: number) => 470 - rise;

/**
 * Everything above the yard: the painted clouds with snow and a blizzard in them, then space.
 */
export class Sky {
  readonly back = new Container();
  /** Blowing snow in front of the tower. */
  readonly veil = new Container();
  /** How strong each spell is at the moment, from 0 to 1. */
  snow = 0;
  storm = 0;
  space = 0;
  /** 0 in the yard, 1 from the first real snow up. */
  height = 0;

  private stars: { sprite: Sprite; seed: number; size: number }[] = [];
  private clouds: { sprite: Sprite; speed: number; x: number; y: number; near: boolean }[] = [];
  private fast = streak();
  private meteorIn = 2;
  private budget = 0;

  constructor(private spot: Texture, star: Texture, painting: Texture) {
    const { width } = SCENE;
    const at = (rise: number) => (middle(rise) - TOP) / (BOTTOM - TOP);
    const air = this.back.addChild(
      new Sprite({
        texture: gradient([
          [0, '#04030d'], [at(9200), '#070618'], [at(8100), '#060a1c'], [at(7500), '#030b17'], [1, 'rgba(3,11,23,0)'],
        ]),
        x: -width,
        y: TOP,
      }),
    );
    air.setSize(width * 3, BOTTOM - TOP);

    // Mirrored on both sides for frames wider than the painting.
    for (const side of [-1, 0, 1]) {
      const clouds = this.back.addChild(new Sprite({ texture: painting, x: side ? (side + 1) * width : 0, y: SKY.top }));
      clouds.setSize(width, SKY.bottom - SKY.top);
      if (side) clouds.scale.x *= -1;
    }

    for (const [x, rise, size, tint, alpha] of [
      [500, 7500, 11, 0x6a35c8, 0.3], [1750, 7900, 13, 0x2453c9, 0.3], [900, 8500, 14, 0xb03a9a, 0.22], [1900, 9100, 12, 0x1f8f9e, 0.22], [500, 9700, 13, 0x5a35c8, 0.28],
    ] as const) {
      const cloud = this.back.addChild(new Sprite({ texture: spot, anchor: 0.5, x, y: middle(rise), tint, alpha, blendMode: 'add' }));
      cloud.scale.set(size, size * 0.55);
      cloud.rotation = rand(-0.5, 0.5);
    }
    const dust = this.back.addChild(new Graphics());
    for (let i = 0; i < 900; i++) {
      // Sparse where the air ends, thick higher up.
      const rise = 6500 + 5000 * Math.random() ** 0.8;
      dust.circle(rand(-width * 0.5, width * 1.5), middle(rise), rand(0.8, 2.8)).fill({ color: Math.random() < 0.3 ? 0xbcd4ff : 0xfff1d6, alpha: rand(0.25, 0.95) * ramp(6300, 7600, rise) });
    }
    for (let i = 0; i < 70; i++) {
      const sprite = this.back.addChild(new Sprite({ texture: star, anchor: 0.5, x: rand(-300, width + 300), y: middle(rand(6800, 10800)), tint: Math.random() < 0.4 ? 0xcfe0ff : 0xffffff }));
      this.stars.push({ sprite, seed: rand(0, 20), size: rand(0.12, 0.42) });
    }
    for (let i = 0; i < 9; i++) {
      const near = i < 4;
      const sprite = (near ? this.veil : this.back).addChild(new Sprite({ texture: spot, anchor: 0.5, tint: 0xc9d8f0 }));
      const size = rand(8, 13);
      sprite.scale.set(size, size * rand(0.2, 0.34));
      this.clouds.push({ sprite, speed: near ? rand(420, 640) : rand(150, 300), x: Math.random(), y: rand(0.05, 0.95), near });
    }
  }

  /** `climb` is how far the camera has gone up; `flow` is 0 while the animation is off. */
  update(climb: number, view: View, flow: number, time: number, back: Particles, front: Particles) {
    const above = Math.max(0, SKY.ground - view.top - view.height);
    this.back.y = FAST.gain * rampSum(0, FAST.over, above) - SLOW.loss * rampSum(SLOW.from, SLOW.from + SLOW.over, above);
    const rise = climb + this.back.y;
    this.snow = spell(TIERS.snow, rise);
    this.storm = spell(TIERS.storm, rise);
    this.space = spell(TIERS.space, rise);
    this.height = ramp(TIERS.snow[0], TIERS.snow[1], rise);

    this.veil.visible = this.storm > 0;
    for (const cloud of this.clouds) {
      const { sprite, speed, near } = cloud;
      const shift = near ? 0 : this.back.y;
      const reach = view.width + 1800;
      cloud.x = (cloud.x + (flow * speed) / reach) % 1;
      sprite.position.set(view.left - 900 + cloud.x * reach, view.top - shift + cloud.y * view.height + 40 * Math.sin(time * 0.6 + speed));
      sprite.alpha = this.storm * (near ? 0.24 : 0.28) * (0.8 + 0.2 * Math.sin(time * 0.9 + speed));
      sprite.visible = this.storm > 0;
    }
    for (const { sprite, seed, size } of this.stars) sprite.scale.set(size * (0.7 + 0.3 * Math.sin(time * 2.2 + seed) * Math.sin(time * 0.7 + seed * 3)));
    if (!flow) return;
    this.fall(view, flow, time, back, front);
    this.meteors(view, flow, back);
  }

  private fall(view: View, dt: number, time: number, back: Particles, front: Particles) {
    const { snow, storm } = this;
    // Wide screens need more flakes for the same thickness.
    this.budget += dt * snow * (26 + 230 * storm) * Math.min(1.5, view.width / 1400);
    const gust = storm * (0.75 + 0.25 * Math.sin(time * 1.1) + 0.2 * Math.sin(time * 2.7));
    for (; this.budget >= 1; this.budget--) {
      const near = Math.random() < 0.35;
      const depth = near ? 1.6 : 1;
      const vx = (rand(10, 60) + gust * rand(620, 980)) * depth;
      const vy = (rand(90, 160) + gust * rand(90, 260)) * depth;
      const quick = storm > 0.35;
      // Where it comes into view: along the top or, blown in, along the left side, as evenly as the wind brings it.
      const { width, height } = view;
      const side = Math.random() * (vx * height + vy * width) < vx * height;
      const x = side ? 0 : rand(0, width);
      const y = side ? rand(0, height) : 0;
      // It fades in before that and fades out after it has left.
      const life = Math.min((width - x) / vx, (height - y) / vy) / 0.55 + 0.4;
      const early = life * 0.1 + 0.05;
      (near ? front : back).spawn(quick ? this.fast : this.spot, {
        x: view.left + x - vx * early, y: view.top + y - vy * early, vx, vy, life,
        scale: quick ? rand(0.25, 0.62) * depth : rand(0.05, 0.12) * depth, alpha: near ? 0.9 : 0.7,
        rotation: quick ? Math.atan2(vy, vx) : 0, sway: quick ? 4 : rand(10, 30), tint: 0xf2f7ff,
      });
    }
  }

  private meteors(view: View, dt: number, back: Particles) {
    this.meteorIn -= dt * this.space;
    if (this.meteorIn > 0) return;
    this.meteorIn = rand(1.4, 4.5);
    const vx = rand(700, 1200) * (Math.random() < 0.5 ? -1 : 1);
    const vy = rand(320, 560);
    back.spawn(this.fast, {
      x: view.left + view.width * (vx > 0 ? rand(-0.05, 0.5) : rand(0.5, 1.05)), y: view.top + view.height * rand(0, 0.35), vx, vy, life: rand(0.5, 0.9),
      scale: rand(1.6, 2.8), endScale: 0.6, rotation: Math.atan2(vy, vx), tint: 0xd8e6ff, blend: 'add',
    });
  }
}
