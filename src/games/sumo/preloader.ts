import './preloader.css';
import { Pendulum } from '../../engine/pendulum';
import { ramp } from '../../engine/ramp';
import { Fire, type FireSpot } from './fire';

const pictures = import.meta.glob<string>(['./preloader/*.webp', '!./preloader/scene.webp'], { eager: true, import: 'default' });
const picture = (name: string) => pictures[`./preloader/${name}.webp`]!;

const WIDTH = 1672;
const HEIGHT = 941;

/** Left, top, width and height in the painting. Each hangs from the middle of its top edge. */
const LANTERNS: [name: string, x: number, y: number, width: number, height: number][] = [
  ['golden_1', 848, 90, 30, 51],
  ['castle_1', 756, 248, 66, 80],
  ['castle_2', 1098, 236, 72, 79],
  ['ramen_1', 812, 368, 44, 69],
  ['ramen_2', 1080, 361, 56, 70],
  ['ramen_3', 1145, 362, 46, 45],
  ['tea_1', 726, 553, 70, 95],
  ['tea_2', 1169, 538, 80, 93],
];
/** The basket of the ramen shop hangs like a lantern but does not shine. */
const DARK = 'ramen_3';

const FIRES: FireSpot[] = [
  { box: [0, 270, 200, 250], rim: [[4, 451], [60, 451], [100, 456], [135, 468], [160, 482]], calm: [[100, 270], [46, 384], [36, 404], [70, 404], [124, 270]], size: 1 },
  { box: [1510, 330, 162, 270], rim: [[1542, 578], [1558, 570], [1590, 557], [1630, 547], [1690, 538]], calm: [[1583, 330], [1598, 400], [1622, 455], [1650, 505], [1672, 540], [1672, 330]], size: 1.15 },
  { box: [1490, 660, 94, 170], rim: [[1504, 800], [1520, 793], [1550, 785], [1582, 778]], size: 0.55 },
];

/** Leaves cut from the painting; the last one is large enough to fly close to the eye. */
const LEAVES = [1, 2, 3, 4, 5, 6].map((n) => picture(`leaf_${n}`));

const rand = (a: number, b: number) => a + Math.random() * (b - a);

interface Leaf {
  view: HTMLImageElement;
  x: number;
  y: number;
  /** 1 for the leaves by the tower, larger for closer ones. */
  near: number;
  fall: number;
  phase: number;
  turn: [x: number, y: number, z: number];
}

/** ?loading=30 keeps the screen for at least 30 seconds, for a good look at it. */
const LEAST = Number(new URLSearchParams(location.search).get('loading')) || 2;

/** The screen shown while the game loads. It does without PixiJS, which is part of what is loading. */
class Preloader {
  private root = document.querySelector<HTMLElement>('#preloader')!;
  private scene = this.root.querySelector<HTMLElement>('.picture')!;
  private bar = this.root.querySelector<HTMLElement>('.meter b')!;
  private percent = this.root.querySelector<HTMLElement>('strong')!;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private started = performance.now();
  private last = this.started;
  private loaded = 0;
  private shown = 0;
  private lanterns: { view: HTMLElement; light?: HTMLElement; x: number; pendulum: Pendulum }[] = [];
  private fires: { fire: Fire; light: HTMLElement }[] = [];
  private leaves: Leaf[] = [];
  /** The part of the painting inside the frame. */
  private seen = { left: 0, right: WIDTH };
  private sizes = new ResizeObserver(() => this.fit());
  private full?: () => void;
  private gone = false;

  constructor() {
    this.sizes.observe(this.root);
    const painting = this.scene.querySelector('img')!;
    // Without the painting there is still the logo and the bar.
    painting.decode().then(() => this.light(painting), () => {});
    requestAnimationFrame((now) => this.tick(now));
  }

  /** How much of the game has arrived, 0 to 1. */
  progress(share: number) {
    this.loaded = Math.max(this.loaded, share);
  }

  /** Runs the bar to its end and uncovers the game. */
  async finish() {
    this.loaded = 1;
    await new Promise<void>((done) => (this.full = done));
    this.root.classList.add('done');
    setTimeout(() => {
      this.gone = true;
      this.sizes.disconnect();
      this.root.remove();
    }, 550);
  }

  fail() {
    this.root.classList.add('failed');
    this.root.querySelector('.status span')!.textContent = 'The game did not load. Refresh the page to try again.';
  }

  /** Covers the frame. Narrow frames look at the tower, wide ones at the whole painting. */
  private fit() {
    const { clientWidth: width, clientHeight: height } = this.root;
    const scale = Math.max(width / WIDTH, height / HEIGHT);
    const middle = 965 - 110 * ramp(560, 1480, width / scale);
    const left = Math.max(width - WIDTH * scale, Math.min(0, width / 2 - middle * scale));
    this.scene.style.transform = `translate(${left}px, ${(height - HEIGHT * scale) / 2}px) scale(${scale})`;
    this.seen = { left: -left / scale, right: (width - left) / scale };
  }

  private light(painting: HTMLImageElement) {
    const glow = (x: number, y: number, size: number, color: string) => {
      const view = document.createElement('div');
      view.className = 'light';
      view.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:radial-gradient(closest-side, ${color}, #0000)`;
      this.scene.append(view);
      return view;
    };
    for (const [name, x, y, width, height] of LANTERNS) {
      const view = new Image(width, height);
      view.src = picture(`lantern_${name}`);
      view.alt = '';
      view.className = 'lantern';
      view.style.cssText = `left:${x}px;top:${y}px`;
      this.scene.append(view);
      const light = name === DARK ? undefined : glow(x + width / 2, y + height * 0.55, height * 2.6, '#ffb04a80');
      this.lanterns.push({ view, light, x, pendulum: new Pendulum(height * rand(1.4, 1.7), rand(1.5, 2)) });
    }
    if (!this.still) {
      for (const spot of FIRES) {
        const fire = new Fire(painting, spot);
        this.scene.append(fire.view);
        const [first, last] = [spot.rim[0]!, spot.rim.at(-1)!];
        this.fires.push({ fire, light: glow((first[0] + last[0]) / 2, (first[1] + last[1]) / 2 - 30 * spot.size, 420 * spot.size, '#ff7a2070') });
      }
      const count = Math.round(8 + (this.seen.right - this.seen.left) / 105);
      for (let i = 0; i < count; i++) this.leaves.push(this.newLeaf(i));
    }
    this.scene.classList.add('ready');
  }

  private newLeaf(i: number): Leaf {
    const near = i % 6 === 5 ? rand(1.7, 2.3) : rand(0.65, 1.25);
    const view = new Image();
    view.src = LEAVES[near > 1.6 ? 5 : i % 5]!;
    view.alt = '';
    view.className = 'leaf';
    // Leaves close to the eye are out of focus.
    if (near > 1.6) view.style.filter = 'blur(1.2px)';
    this.scene.append(view);
    const { left, right } = this.seen;
    return { view, near, x: rand(left - 200, right), y: rand(-60, HEIGHT), fall: rand(62, 100), phase: rand(0, 6.3), turn: [rand(1.1, 2.4), rand(0.9, 2), rand(-0.9, 0.9)] };
  }

  /** Gusts, as in the game. */
  private wind(time: number) {
    return (0.55 + 0.45 * Math.sin(time * 0.43 + 1) * Math.sin(time * 0.17 + 1)) * (Math.sin(time * 1.9) + 0.45 * Math.sin(time * 3.7) + 0.35);
  }

  private tick(now: number) {
    if (this.gone) return;
    requestAnimationFrame((next) => this.tick(next));
    // Unpacking the game holds frames up; nothing should jump after that.
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    this.count(dt, (now - this.started) / 1000);
    if (!this.still) this.move((now - this.started) / 1000, dt);
  }

  private count(dt: number, time: number) {
    const aim = Math.min(this.loaded, time / LEAST);
    this.shown = Math.max(this.shown, Math.min(aim, this.shown + (aim - this.shown) * Math.min(1, dt * 7) + dt * 0.02));
    const percent = Math.floor(this.shown * 100 + 0.01);
    this.bar.style.transform = `scaleX(${this.shown})`;
    if (this.percent.textContent !== `${percent}%`) {
      this.percent.textContent = `${percent}%`;
      this.root.querySelector('.meter')!.setAttribute('aria-valuenow', String(percent));
    }
    if (this.shown >= 1) this.full?.();
  }

  private move(time: number, dt: number) {
    this.lanterns.forEach(({ view, light, x, pendulum }, i) => {
      const angle = pendulum.step(0, 0, this.wind(time + x * 0.004) * 3.4, dt);
      view.style.transform = `rotate(${angle}rad)`;
      if (light) light.style.opacity = String(0.62 + 0.14 * Math.sin(time * 2.3 + i * 1.7) + 0.09 * Math.sin(time * 11 + i * 4) * Math.sin(time * 1.1 + i));
    });
    this.fires.forEach(({ fire, light }, i) => {
      fire.update(time, dt);
      light.style.opacity = String(0.7 + 0.13 * Math.sin(time * 9.1 + i * 2) + 0.1 * Math.sin(time * 23 + i));
    });
    const { left, right } = this.seen;
    for (const l of this.leaves) {
      const { near, phase, turn } = l;
      // A leaf slides sideways while it is flat and drops while it is on edge.
      const flat = Math.cos(time * turn[0] + phase);
      l.x += (34 + 26 * this.wind(time + l.y * 0.002) + 60 * Math.sin(time * turn[0] * 0.5 + phase)) * near * dt;
      l.y += l.fall * near * (0.65 + 0.55 * (1 - Math.abs(flat))) * dt;
      if (l.y > HEIGHT + 60 || l.x > right + 80) {
        l.x = rand(left - 260, right - 60);
        l.y = rand(-160, -60);
      }
      l.view.style.transform = `translate(${l.x}px, ${l.y}px) scale(${near}) rotate(${phase + turn[2] * time}rad) rotateX(${time * turn[0] + phase}rad) rotateY(${0.7 * Math.sin(time * turn[1])}rad)`;
    }
  }
}

export const preloader = new Preloader();
