import gsap from 'gsap';
import { Application, Assets, Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { Banner } from '../../engine/banner';
import { Particles } from '../../engine/particles';
import { Pendulum } from '../../engine/pendulum';
import { ramp } from '../../engine/ramp';
import { gradient, softSpot, twinkle } from '../../engine/textures';
import { Basket } from './basket';
import { Chest } from './chest';
import { type Fruit, SCENE } from './config';
import { Seller, Thief } from './figures';
import { letters, LOSS, WIN } from './look';
import { Reveal } from './reveal';
import type { SoundName } from './sounds';
import { Weather } from './weather';

const NIGHT = '#0b1030';
/** How far the cursor pushes things, in units of the painting: the town away from it, the near corners against it. */
const PARALLAX = { town: [-15, -6], corners: [44, 16] } as const;
/** The town is a little larger than the frame, so its edges never show. */
const SPARE = 1.045;
/** Units of the painting that a phone has to show: the three chests and some air. */
const NARROW = 630;
/** Phones keep this much of the pavement between the chests and the controls, for the basket. */
const PAVEMENT = 92;

/** Put in by vite.config.ts. */
declare const __ART_VERSION__: string;

export interface Place {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Lantern {
  view: Container;
  lights: Sprite[];
  pendulum: Pendulum;
  seed: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

export class MarketScene {
  readonly app = new Application();
  private stillness = false;

  /** Height in pixels the controls take at the bottom of the frame. */
  controls = () => 90;
  /** Where the ladder of multipliers ends, in pixels from the top of the frame. */
  ladder = () => 0;
  /** Called on the moment something can be heard. */
  onSound?: (name: SoundName, delay?: number) => void;
  /** Where the chests are now, in pixels of the frame. */
  onPlace?: (chests: Place[]) => void;
  /** A big announcement appears or is gone. */
  onSign?: (shown: boolean) => void;
  /** How much of the art has arrived, 0 to 1. */
  onProgress?: (share: number) => void;
  /** Chests wait to be chosen: they glow in turns. */
  inviting = false;

  /** The town and the pavement, the stall with the figures, and the two things close to the eye. */
  private town = new Container();
  private ground = new Container();
  private field = new Container();
  private corners: { view: Container; side: -1 | 1 }[] = [];
  private figures = new Container();
  private boxes = new Container();
  private weather!: Weather;
  private thief!: Thief;
  private seller!: Seller;
  private chests: Chest[] = [];
  private basket!: Basket;
  private reveal!: Reveal;
  private lanterns: Lantern[] = [];
  private lamps: { sprite: Sprite; base: number; seed: number }[] = [];
  private motes = new Particles();
  private sparks = new Particles();
  private shades: { top: Sprite; left: Sprite } = { top: new Sprite(), left: new Sprite() };
  private flash = new Graphics().rect(0, 0, 1, 1).fill(0xffffff);
  private pain = new Graphics().rect(0, 0, 1, 1).fill(0xff1a10);
  private cry = new Text({ text: 'AAARGH!', anchor: 0.5, resolution: 2, style: letters(120, '#ff4030', '#fff4e0') });
  private biter: Sprite | null = null;
  private prize!: Banner;
  private caught!: Banner;
  private spot!: Texture;
  private star!: Texture;

  private home = { thief: { x: 0, y: 0, scale: 1 }, seller: { x: 0, y: 0, scale: 1 } };
  private view = { scale: 1, x: 0, y: 0 };
  /** Where the cursor is, from -1 to 1, and where the picture has followed it to. */
  private aim = { x: 0, y: 0 };
  private look = { x: 0, y: 0 };
  private touch = matchMedia('(hover: none)').matches;
  private shake = 0;
  private running = 0;
  private time = 0;
  private moteIn = 0;

  /** Animation off: nothing sways, flickers or flies. */
  get still() {
    return this.stillness;
  }

  set still(on: boolean) {
    this.stillness = on;
    // Moves still run in order, only too fast to see.
    gsap.globalTimeline.timeScale(on ? 25 : 1);
    if (on) {
      this.motes.clear();
      this.sparks.clear();
    }
  }

  async init(host: HTMLElement) {
    await this.app.init({ resizeTo: host, background: NIGHT, antialias: true, autoDensity: true, resolution: Math.min(devicePixelRatio, 2), preference: 'webgl' });
    this.app.canvas.setAttribute('aria-hidden', 'true');
    host.append(this.app.canvas);
    // The page lives in games/fruit-heist/, the assets at the site root.
    const assets = new URL('../../assets/', location.href).href;
    await Assets.init({ basePath: assets, manifest: `${assets}manifest.json?v=${__ART_VERSION__}` });
    await Assets.loadBundle('fruit', (share) => this.onProgress?.(share));
    this.spot = softSpot();
    this.star = twinkle();
    this.build();
    this.app.renderer.on('resize', () => this.layout());
    this.layout();
    // The frame can change its height while the window stays the same, and Pixi watches only the window.
    new ResizeObserver(() => {
      const { width, height } = this.app.screen;
      if (host.clientWidth !== Math.round(width) || host.clientHeight !== Math.round(height)) this.app.resize();
    }).observe(host);
    this.app.ticker.add(({ deltaMS }) => this.update(Math.min(deltaMS, 50) / 1000));
  }

  private art(name: string): Texture {
    return Assets.get(name);
  }

  private light(to: Container, x: number, y: number, size: number, base: number, tint = 0xffa640) {
    const sprite = to.addChild(new Sprite({ texture: this.spot, anchor: 0.5, x, y, tint, alpha: base, blendMode: 'add' }));
    sprite.width = sprite.height = size;
    this.lamps.push({ sprite, base, seed: Math.random() * 100 });
    return sprite;
  }

  private build() {
    const { width, height, floorY, horizonY } = SCENE;
    this.town.pivot.set(width / 2, horizonY);
    this.town.addChild(new Sprite({ texture: this.art('market_back'), width, height }));
    this.weather = new Weather(this.art('market_skymask'), this.spot);
    this.weather.onStrike = () => this.onSound?.('thunder', rand(0.5, 1.3));
    this.town.addChild(this.weather);
    for (const [x, y, size] of SCENE.lamps) this.light(this.town, x, y, 150 * size, 0.42);

    const paving = this.art('market_ground');
    // Phones see a little below the painting: the pavement goes on as its own reflection.
    const below = new Sprite({ texture: paving, y: height * 2 - horizonY - 2, tint: 0x8a86a0 });
    below.scale.y = -1;
    this.ground.addChild(new Graphics().rect(-200, height, width + 400, 900).fill(0x0c0a1c), below, new Sprite({ texture: paving, y: horizonY }));

    this.field.addChild(new Sprite({ texture: this.art('market_stall'), ...SCENE.stall }));
    for (const { name, x, y, hook } of SCENE.lanterns) this.hang(name, x, y, hook);
    this.thief = new Thief(this.art('thief'), this.spot);
    this.seller = new Seller(this.art('seller'), this.spot);
    this.seller.onSnore = () => this.onSound?.('snore');
    this.figures.addChild(this.seller.view, this.thief.view);
    SCENE.chests.forEach((x, i) => {
      const kind = i === 1 ? 'mid' : 'side';
      const chest = new Chest(kind, i === 0, this.art(`chest_${kind}_lid`), this.art(`chest_${kind}_body`), this.spot);
      chest.view.position.set(x, floorY);
      this.chests.push(chest);
    });
    // The middle one stands in front of its neighbours.
    this.boxes.addChild(this.chests[0]!.view, this.chests[2]!.view, this.chests[1]!.view);
    this.field.addChild(this.boxes, this.figures, this.motes);

    for (const side of [-1, 1] as const) {
      const view = new Container();
      const texture = this.art(side < 0 ? 'corner_left' : 'corner_right');
      // The pictures go on a little beyond the frame, for the parallax.
      view.addChild(new Sprite({ texture, anchor: { x: side < 0 ? 0 : 1, y: 1 }, x: side * 60, y: 60 }));
      if (side < 0) {
        this.light(view, 92, -205, 300, 0.6);
        this.light(view, 140, -170, 230, 0.45);
      }
      this.corners.push({ view, side });
    }

    const dark = gradient([[0, 'rgba(0,0,0,.8)'], [1, 'rgba(0,0,0,0)']]);
    this.shades.top.texture = this.shades.left.texture = dark;
    this.shades.left.rotation = -Math.PI / 2;
    this.flash.tint = 0x9db4ff;
    this.flash.blendMode = 'add';
    this.flash.alpha = this.pain.alpha = 0;
    this.basket = new Basket(this.art('basket'), this.art('basket_front'), this.spot);
    this.reveal = new Reveal(this.spot);
    this.cry.visible = false;
    this.prize = new Banner(this.spot, WIN, 'YOU WON', '', 150);
    this.caught = new Banner(this.spot, LOSS, 'THE SELLER WOKE UP', 'BUSTED!', 170);
    for (const banner of [this.prize, this.caught]) banner.onShown = (shown) => this.onSign?.(shown);
    this.app.stage.addChild(
      this.town, this.ground, this.field, ...this.corners.map((c) => c.view), this.flash, this.shades.top, this.shades.left,
      this.basket, this.reveal, this.sparks, this.pain, this.cry, this.prize, this.caught,
    );
  }

  private hang(name: string, x: number, y: number, hook: { x: number; y: number }) {
    const view = new Container();
    view.pivot.copyFrom(hook);
    view.position.copyFrom(hook);
    const sprite = view.addChild(new Sprite({ texture: this.art(name), x, y }));
    const middle = { x: x + sprite.width / 2, y: y + sprite.height * 0.52 };
    this.field.addChild(view);
    const lights = [this.light(view, middle.x, middle.y, 430, 0.5), this.light(view, middle.x, middle.y, 170, 0.55, 0xffd070)];
    this.lanterns.push({ view, lights, pendulum: new Pendulum(sprite.height * 1.5, 1.5), seed: x });
  }

  private layout() {
    const { width: w, height: h } = this.app.screen;
    const { width, height, centerX, floorY } = SCENE;
    const small = w <= 860;
    const floor = h - this.controls();
    const scale = Math.max(w / width, Math.min(h / height, w / NARROW));
    // The chests stand right above the controls. The top of the painting may go out of sight, but never come down into the frame.
    const x = w / 2 - centerX * scale;
    const y = Math.min(0, floor - (small ? PAVEMENT : 0) - floorY * scale);
    this.view = { scale, x, y };
    for (const part of [this.field, this.ground]) {
      part.scale.set(scale);
      part.position.set(x, y);
    }
    this.town.scale.set(scale * SPARE);
    for (const { view } of this.corners) view.scale.set(scale);

    // Where there is no room beside the chests the two men step behind them.
    const near = ramp(690, 330, w / 2 / scale);
    const mix = (a: number, b: number) => a + (b - a) * near;
    this.home = {
      thief: { x: mix(SCENE.thief.feet.x, 672), y: mix(SCENE.thief.feet.y, 668), scale: mix(1, 0.68) },
      seller: { x: mix(SCENE.seller.feet.x, 1030), y: mix(SCENE.seller.feet.y, 664), scale: mix(1, 0.66) },
    };
    this.field.addChildAt(this.figures, near > 0.4 ? this.field.getChildIndex(this.boxes) : this.field.children.length - 1);
    for (const who of ['thief', 'seller'] as const) {
      const { x: at, y: on, scale: size } = this.home[who];
      gsap.killTweensOf(this[who].view);
      this[who].view.position.set(at, on);
      this[who].view.scale.set(size);
    }

    const { top, left } = this.shades;
    top.setSize(w, 90);
    left.position.set(0, h);
    left.setSize(h, small ? 110 : 195);
    this.flash.scale.set(w, h);
    this.pain.scale.set(w, h);
    this.reveal.resize(w, h, floor);

    // The basket: in the corner under the ladder; where the frame is too low for both, beside it; on phones on the pavement.
    if (small) {
      this.basket.scale.set(0.2);
      const top = floor - 8 - 580 * 0.2;
      this.basket.position.set(top > this.ladder() ? 58 : 128, floor - 8);
    } else {
      const aside = (w - 631) / 2;
      const under = (h / 2 - 170) / 590;
      const fits = under > 0.24 || aside < 270;
      this.basket.scale.set(Math.min(fits ? under : (h * 0.3) / 590, 0.36, (aside - 30) / 440));
      this.basket.position.set(fits ? Math.max(76, Math.min(aside, 250) / 2) : 200, h - 16);
    }
    const sign = Math.min(1, h / 941) * 0.95;
    for (const banner of [this.prize, this.caught]) {
      banner.scale.set(sign);
      banner.position.set(w / 2, h * 0.42);
    }
    this.place();
    this.onPlace?.(SCENE.chests.map((at) => ({ left: x + (at - 94) * scale, top: y + (floorY - 200) * scale, width: 188 * scale, height: 204 * scale })));
  }

  /** Puts what follows the cursor in its place. */
  private place() {
    const { width: w, height: h } = this.app.screen;
    const { scale, y } = this.view;
    const { look } = this;
    const jolt = () => rand(-1, 1) * this.shake * scale;
    this.town.position.set(w / 2 + look.x * PARALLAX.town[0] * scale, y + SCENE.horizonY * scale + look.y * PARALLAX.town[1] * scale);
    this.field.position.set(this.view.x + jolt(), y + jolt());
    for (const { view, side } of this.corners) {
      view.position.set((side < 0 ? 0 : w) - look.x * PARALLAX.corners[0] * scale, h - look.y * PARALLAX.corners[1] * scale);
    }
  }

  /** The cursor, from -1 to 1 in both directions. */
  follow(x: number, y: number) {
    this.aim = { x, y };
  }

  hover(chest: number, on: boolean) {
    this.chests[chest]!.hover(on);
    if (on) this.onSound?.('hover');
  }

  hurry() {
    this.reveal.hurry();
  }

  private wind(offset: number) {
    const t = this.time + offset;
    return (0.55 + 0.45 * Math.sin(t * 0.43) * Math.sin(t * 0.17 + 1)) * (Math.sin(t * 1.9) + 0.45 * Math.sin(t * 3.7) + 0.35);
  }

  private update(dt: number) {
    // The clock of everything that moves on its own.
    const flow = this.still ? 0 : dt;
    this.time += flow;
    const { time, look } = this;
    const aim = this.still ? { x: 0, y: 0 } : this.touch ? { x: Math.sin(time * 0.35), y: 0.6 * Math.sin(time * 0.27) } : this.aim;
    look.x += (aim.x - look.x) * Math.min(1, dt * 5);
    look.y += (aim.y - look.y) * Math.min(1, dt * 5);
    if (this.still) this.shake = 0;
    this.place();

    this.weather.update(flow);
    this.flash.alpha = this.weather.light * 0.11;
    for (const { sprite, base, seed } of this.lamps) {
      const t = time + seed;
      sprite.alpha = base * (0.8 + 0.1 * Math.sin(t * 8.3) + 0.1 * Math.sin(t * 21) * Math.sin(t * 1.3) + 0.12 * Math.sin(t * 2.7));
    }
    for (const { view, pendulum, seed } of this.lanterns) {
      view.rotation = this.still ? pendulum.rest() : pendulum.step(0, 0, this.wind(seed * 0.004) * 3, dt);
    }
    if (this.running && flow) {
      this.thief.body.y = -Math.abs(Math.sin(time * 15)) * 34 * this.running;
      this.thief.body.rotation = Math.sin(time * 15) * 0.05 * this.running;
    }
    this.thief.update(flow);
    this.seller.update(flow);
    this.chests.forEach((chest, i) => chest.invite(this.inviting ? (this.still ? 0.3 : 0.55 * Math.max(0, Math.sin(time * 2.2 - i * 1.1)) ** 3) : 0));
    if (this.biter) this.biter.position.copyFrom(this.thief.hand);
    if (this.cry.visible && flow) this.cry.rotation = -0.08 + rand(-0.035, 0.035);
    this.air(flow);
    this.motes.update(flow);
    this.sparks.update(flow);
  }

  /** Embers and fireflies between the stalls. */
  private air(flow: number) {
    this.moteIn -= flow;
    if (!flow || this.moteIn > 0) return;
    this.moteIn = rand(0.12, 0.35);
    const { width: w, height: h } = this.app.screen;
    const { scale, x, y } = this.view;
    this.motes.spawn(this.spot, {
      x: (rand(0, w) - x) / scale, y: (rand(h * 0.25, h) - y) / scale, vx: rand(-12, 26), vy: rand(-34, -10), life: rand(3, 6), scale: rand(0.05, 0.13), endScale: 0.02,
      alpha: rand(0.5, 1), sway: rand(6, 22), tint: Math.random() < 0.75 ? 0xffb347 : 0xd8ff7a, blend: 'add',
    });
  }

  private burst(at: { x: number; y: number }, tint: number, count: number, power: number) {
    if (this.still) return;
    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(0.25, 1) * power;
      this.sparks.spawn(i % 3 ? this.star : this.spot, {
        ...at, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - power * 0.25, life: rand(0.5, 1.2), scale: rand(0.15, 0.55), endScale: 0.04, gravity: power * 0.9, drag: 1.4,
        spin: rand(-5, 5), tint: i % 2 ? tint : 0xfff0b0, blend: 'add',
      });
    }
  }

  /** The thief creeps up to a chest and bends over it. */
  private async approach(chest: Chest) {
    const { thief } = this;
    const { x, scale } = this.home.thief;
    const { hand, feet } = SCENE.thief;
    const goal = chest.view.x - (hand.x - feet.x) * scale - 6;
    const far = Math.abs(goal - thief.view.x);
    this.running = 0.45;
    if (far > 60) this.onSound?.('steps');
    await gsap.to(thief.view, { x: Math.max(goal, x), duration: 0.18 + far / 1500, ease: 'power1.inOut' });
    this.running = 0;
    gsap.to(thief.body, { y: 0, rotation: 0, duration: 0.1 });
    await gsap.to(thief, { lean: 1, duration: 0.16, ease: 'power2.out' });
  }

  private stepBack() {
    const { thief } = this;
    gsap.to(thief, { lean: 0, duration: 0.3 });
    this.running = 0.35;
    gsap.to(thief.view, { x: this.home.thief.x, duration: 0.55, ease: 'power1.inOut', onComplete: () => void ((this.running = 0), gsap.to(thief.body, { y: 0, rotation: 0, duration: 0.1 })) });
  }

  /** A fruit: out of the chest, over the whole frame, into the basket. */
  async steal(index: number, fruit: Fruit, multiplier: number, golden: boolean) {
    const chest = this.chests[index]!;
    const { width: w, height: h } = this.app.screen;
    await this.approach(chest);
    this.onSound?.('chest');
    chest.open(fruit.light);
    await gsap.delayedCall(0.2, () => {});
    this.onSound?.(golden ? 'bonus' : 'reveal');
    this.burst(chest.opening, fruit.light, golden ? 40 : 18, h * 0.7);
    const texture = this.art(`fruit_${fruit.name}`);
    if (golden) gsap.delayedCall(0.35, () => [0.2, 0.5, 0.8].forEach((at) => this.burst({ x: w * at, y: h * 0.35 }, fruit.light, 26, h * 0.8)));
    await this.reveal.play({
      texture, light: fruit.light, title: golden ? `SUPER BONUS ${fruit.label}` : fruit.label, value: golden ? '×2' : `${multiplier.toFixed(2)}×`,
      from: chest.opening, to: () => this.basket.target, hold: golden ? 1.7 : 0.72,
      onLeave: () => {
        this.onSound?.('fly');
        chest.close();
        this.stepBack();
      },
    }, this.still);
    this.onSound?.('plop');
    this.burst(this.basket.target, fruit.light, golden ? 30 : 12, h * 0.4);
    this.basket.add(texture, multiplier, golden);
    if (golden && !this.still) await gsap.delayedCall(0.5, () => {});
  }

  /** A rat: it bites, he screams, the seller wakes up and the thief has to run. */
  async bite(index: number) {
    const chest = this.chests[index]!;
    const { thief, seller, cry } = this;
    const { width: w, height: h } = this.app.screen;
    const texture = this.art('rat');
    await this.approach(chest);
    this.onSound?.('chest');
    chest.open(0xff3a20);
    await gsap.delayedCall(0.2, () => {});
    this.onSound?.('squeak');
    this.jolt(14);
    const size = 150 * this.home.thief.scale * this.view.scale;
    await this.reveal.play({
      texture, light: 0xff2a14, title: 'A RAT!', value: '', from: chest.opening, to: () => ({ ...thief.hand, width: size }), hold: 0.75, shade: 0x2a0204, angry: true,
    }, this.still);
    // It hangs on his finger from now on.
    const biter = (this.biter = new Sprite({ texture, anchor: { x: 0.5, y: 0.35 }, scale: size / Math.max(texture.width, texture.height) }));
    this.sparks.addChild(biter);
    this.onSound?.('scream');
    this.jolt(26);
    this.weather.strike();
    if (!this.still) gsap.fromTo(this.pain, { alpha: 0.5 }, { alpha: 0, duration: 0.6 });
    chest.close();
    const at = thief.hand;
    const fit = Math.min(1, h / 941, (w * 0.5) / 420);
    cry.visible = true;
    cry.position.set(Math.max(w * 0.27, at.x - 20), at.y - 210 * fit);
    gsap.fromTo(cry.scale, { x: 0.2 * fit, y: 0.2 * fit }, { x: fit, y: fit, duration: 0.3, ease: 'back.out(2.6)' });
    gsap.to(thief, { lean: -0.7, duration: 0.12 });
    const kick = gsap.timeline().to(thief.body, { y: -80, duration: 0.18, ease: 'power2.out', yoyo: true, repeat: 3 }).to(thief.body, { rotation: 0.1, duration: 0.05, yoyo: true, repeat: 13 }, 0);
    if (!this.still) gsap.to(biter, { rotation: 0.5, duration: 0.09, yoyo: true, repeat: 40, ease: 'sine.inOut' });
    await gsap.delayedCall(0.5, () => {});
    seller.wake();
    this.onSound?.('thief', 0.15);
    this.basket.empty(this.sparks, true);
    this.onSound?.('spill', 0.1);
    await kick;
    cry.visible = false;
    const sign = this.caught.play(this.still, w / this.caught.scale.x - 40, 1.7);
    await this.flee(0.9);
    await sign;
    gsap.killTweensOf(biter);
    this.biter = null;
    biter.destroy();
  }

  /** The thief gets away with the basket. */
  async escape(prize: string) {
    const { width: w, height: h } = this.app.screen;
    const { thief } = this;
    this.prize.write(prize);
    const sign = this.prize.play(this.still, w / this.prize.scale.x - 40, 2);
    this.basket.empty(this.sparks, false);
    for (const at of [0.25, 0.75, 0.5]) this.burst({ x: w * at, y: h * 0.4 }, 0xffd23d, 26, h * 0.8);
    await gsap.timeline().to(thief.body, { y: -60, duration: 0.17, ease: 'power2.out', yoyo: true, repeat: 3 });
    await this.flee(1);
    await sign;
  }

  private async flee(duration: number) {
    const { thief } = this;
    this.onSound?.('steps');
    thief.body.scale.x = -1;
    gsap.to(thief, { lean: 0.5, rush: 1, duration: 0.2 });
    this.running = 1;
    const out = -this.view.x / this.view.scale - 420;
    await gsap.to(thief.view, { x: Math.min(out, -400), duration, ease: 'power1.in' });
  }

  /** The seller nods off again, and the thief is back. */
  async reset() {
    const { thief } = this;
    this.seller.sleep();
    thief.body.scale.x = 1;
    thief.lean = thief.rush = 0;
    this.running = 0.4;
    await gsap.to(thief.view, { x: this.home.thief.x, duration: 0.8, ease: 'power2.out' });
    this.running = 0;
    gsap.to(thief.body, { y: 0, rotation: 0, duration: 0.1 });
  }

  private jolt(power: number) {
    if (this.still) return;
    gsap.killTweensOf(this, 'shake');
    gsap.fromTo(this, { shake: power }, { shake: 0, duration: 0.6 });
  }
}
