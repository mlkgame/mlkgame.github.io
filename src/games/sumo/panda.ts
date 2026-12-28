import gsap from 'gsap';
import { Graphics, type Texture } from 'pixi.js';
import { blob, lines, Puppet, Spring } from '../../engine/puppet';
import { ramp } from '../../engine/ramp';
import type { Mood } from '../../engine/voice';

/** The painting the numbers below are measured on: scene units from the corner of panda.png. */
const ART = { width: 220, height: 340 };
const NECK = { x: 105, y: 114 };
/** The lids close on this line. */
const EYES = 76;

/** The line of his painted mouth, and how far the jaw can drop. */
const MOUTH = { left: 88, right: 112.5, middle: 99 };
const JAW = 9;
const lips = (x: number) => 97.4 - 0.031 * (x - MOUTH.middle) ** 2;

/** Seconds he can stay awake before he falls asleep again. */
const AWAKE = 10;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** How much each part of the body moves one point of the mesh. */
interface Point {
  x: number;
  y: number;
  /** 0 at the soles, 1 from the belt up. */
  hip: number;
  chest: number;
  belly: number;
  head: number;
  hat: number;
  face: number;
  eye: number;
  /** How far down the point goes when the mouth opens, and when its corners drop. */
  open: number;
  sad: number;
  hem: number;
  /** The end of the sheath, sticking out behind his back. */
  sword: number;
}

function point(x: number, y: number): Point {
  // The chin hangs lower than the brim of the hat.
  const collar = 105 + 14 * Math.exp(-(((x - 100) / 42) ** 2));
  // The brim crosses the forehead; at the sides the whole of it belongs to the hat.
  const front = 61 + 9 * (Math.max(0, x - 100) / 50) ** 2;
  const brim = front + 46 * Math.max(1 - ramp(58, 68, x), ramp(147, 154, x));
  const ring = (cx: number) => 1 - ramp(4.5, 10, Math.hypot(x - cx, y - EYES));
  const u = (x - MOUTH.middle) / (x < MOUTH.middle ? MOUTH.middle - MOUTH.left : MOUTH.right - MOUTH.middle);
  const below = y - lips(x);
  return {
    x,
    y,
    open: JAW * Math.sqrt(Math.max(0, 1 - u * u)) * ramp(-0.8, 0.8, below) * (1 - ramp(4, 17, below)),
    sad: 4 * u * u * blob(x, y, 100, 94, 20, 10, 0.55, 1),
    hip: 1 - ramp(262, 318, y),
    chest: 1 - ramp(120, 200, y),
    belly: blob(x, y, 100, 165, 90, 75, 0.3, 1.1),
    head: 1 - ramp(collar - 7, collar + 9, y),
    hat: 1 - ramp(brim - 4, brim + 5, y),
    face: blob(x, y, 98, 84, 46, 32, 0.4, 1) * ramp(61, 68, y),
    eye: Math.max(ring(86.8), ring(112.5)),
    hem: ramp(195, 268, y) * (1 - ramp(272, 290, y)) * (1 - ramp(176, 190, x)),
    sword: ramp(172, 212, x) * ramp(215, 245, y),
  };
}

/** Along the lips: the upper and the lower edge of the open mouth. */
const EDGE = Array.from({ length: 11 }, (_, i) => MOUTH.left + 1 + (i * (MOUTH.right - MOUTH.left - 2)) / 10)
  .map((x) => ({ top: point(x, lips(x) - 0.8), bottom: point(x, lips(x) + 0.8) }));

const CALM = { squat: 0, lean: 0, tilt: 0, look: 0, nod: 0, eyes: 0, wide: 0, hop: 0, open: 0, sad: 0 };

/** The samurai panda by the house: he keeps watch, follows the houses with his eyes and minds the score. */
export class Panda {
  private puppet: Puppet<Point>;
  /** What gestures aim at. The springs below give it weight. */
  private pose = { ...CALM };
  private squat = new Spring(210, 15);
  /** The hat sits loosely: it lags behind the head. */
  private hat = new Spring(260, 11);
  private hem = new Spring(60, 3.4);
  private sword = new Spring(90, 5);
  private lastHop = { y: 0, speed: 0 };
  private time = rand(0, 10);
  private blinkIn = 1.2;
  private gestureIn = 4;
  private sleeping = false;
  private sleepIn = AWAKE;
  private gesture: gsap.core.Timeline | null = null;
  private mouth = new Graphics();

  constructor(texture: Texture, width: number) {
    this.puppet = new Puppet(
      texture, ART, width / ART.width, lines(ART.width, 6, [54, 156, 1.5]), lines(ART.height, 6, [60, 105, 1.5]), point,
    );
    this.mouth.scale.set(width / ART.width);
    this.view.addChild(this.mouth);
  }

  get view() {
    return this.puppet.view;
  }

  /** The crane lets go: he looks up at the house. */
  watch() {
    this.begin()
      .to(this.pose, { look: -0.7, nod: -1, tilt: -0.5, duration: 0.18, ease: 'power2.out' })
      .to(this.pose, { look: 0, nod: 0, tilt: 0, duration: 0.5, ease: 'sine.inOut' }, 0.7);
  }

  /** It has landed: a nod of respect. */
  approve() {
    this.squat.speed += 55;
    this.begin()
      .to(this.pose, { look: -0.4, nod: 1, sad: -0.8, duration: 0.18, ease: 'power2.out' }, 0.12)
      .to(this.pose, { eyes: 1, duration: 0.08 }, 0.14)
      .to(this.pose, { nod: -0.3, duration: 0.2, ease: 'sine.inOut' }, 0.34)
      .to(this.pose, { eyes: 0, duration: 0.12 }, 0.4)
      .to(this.pose, { look: 0, nod: 0, duration: 0.35, ease: 'sine.inOut' }, 0.56)
      .to(this.pose, { sad: 0, duration: 0.4 }, 1.1);
  }

  /** The next house is the golden one: he gapes at it. */
  marvel() {
    this.begin()
      .to(this.pose, { wide: 1, open: 0.9, look: -0.6, nod: -1.1, hop: 6, duration: 0.14, ease: 'power2.out' }, 0)
      .to(this.pose, { hop: 0, duration: 0.12, ease: 'power2.in' }, 0.15)
      .to(this.pose, { open: 0.3, sad: -1, duration: 0.3 }, 1)
      .to(this.pose, { ...CALM, duration: 0.45, ease: 'sine.inOut' }, 1.7);
  }

  /** The wrestler says something. The guard understands no more than we do. */
  listen(mood: Mood) {
    if (this.sleeping) return;
    const line = this.begin().to(this.pose, { look: -1, tilt: -0.5, duration: 0.3, ease: 'sine.out' }, 0.35);
    if (mood === 'boast') {
      line.to(this.pose, { eyes: 1, sad: -1, open: 0.5, duration: 0.2 }, 1);
      for (let i = 0; i < 4; i++) line.to(this.pose, { nod: i % 2 ? 0.2 : -0.7, squat: i % 2 ? 0 : 2.5, duration: 0.13, ease: 'sine.inOut' }, 1.1 + i * 0.13);
    } else if (mood === 'grumble') {
      line.to(this.pose, { wide: 0.6, sad: 1, nod: 0.4, duration: 0.2 }, 0.7);
    } else {
      line.to(this.pose, { tilt: 1.1, sad: 0.5, duration: 0.3, ease: 'sine.inOut' }, 1.2);
    }
    line.to(this.pose, { ...CALM, duration: 0.4, ease: 'sine.inOut' }, 2.3);
  }

  /** The tower falls: he jumps, his hat flies up, and he shakes his head. */
  startle() {
    const line = this.begin()
      .to(this.pose, { wide: 1, open: 1, sad: 0.6, look: -1, nod: -0.6, lean: 5, duration: 0.1, ease: 'power2.out' })
      .to(this.pose, { hop: 13, duration: 0.17, ease: 'power2.out' }, 0)
      .to(this.pose, { hop: 0, duration: 0.17, ease: 'power2.in' }, 0.17)
      .call(() => void (this.squat.speed += 130), undefined, 0.34)
      .to(this.pose, { wide: 0, lean: 0, open: 0, sad: 1, duration: 0.3 }, 1)
      .to(this.pose, { eyes: 1, nod: 0.8, duration: 0.2 }, 1.05);
    for (let i = 0; i < 4; i++) line.to(this.pose, { look: i % 2 ? -0.8 : 0.8, duration: 0.2, ease: 'sine.inOut' }, 1.25 + i * 0.2);
    line.to(this.pose, { eyes: 0, nod: 0, look: 0, sad: 0, duration: 0.3, ease: 'sine.inOut' }, 2.1);
  }

  /** The prize: two hops, then a bow. */
  cheer() {
    const line = this.begin().to(this.pose, { open: 0.8, sad: -1, duration: 0.12 }, 0);
    for (const at of [0, 0.42]) {
      line
        .to(this.pose, { squat: 7, duration: 0.1, ease: 'sine.out' }, at)
        .to(this.pose, { hop: 15, squat: 0, tilt: at ? -0.8 : 0.8, duration: 0.15, ease: 'power2.out' }, at + 0.1)
        .to(this.pose, { hop: 0, tilt: 0, duration: 0.15, ease: 'power2.in' }, at + 0.25)
        .call(() => void (this.squat.speed += 70), undefined, at + 0.4);
    }
    line
      .to(this.pose, { nod: 1.8, eyes: 1, squat: 5, open: 0, duration: 0.3, ease: 'sine.inOut' }, 1.05)
      .to(this.pose, { nod: 0, eyes: 0, squat: 0, sad: 0, duration: 0.4, ease: 'sine.inOut' }, 1.75);
  }

  /** Glances up the tower or along the yard. */
  private glance() {
    const side = Math.random() < 0.65 ? -1 : 1;
    this.begin()
      .to(this.pose, { look: side, nod: side < 0 ? -0.6 : 0.2, tilt: side * 0.5, lean: side * 1.5, duration: 0.45, ease: 'sine.inOut' })
      .to(this.pose, { look: 0, nod: 0, tilt: 0, lean: 0, duration: 0.55, ease: 'sine.inOut' }, rand(1.3, 2.4));
  }

  /** Falls asleep on duty, his head sinking with every breath, until something wakes him. */
  private sleep() {
    this.begin()
      .to(this.pose, { eyes: 1, nod: 1.6, tilt: 0.7, squat: 4, duration: 1.2, ease: 'sine.in' })
      .to(this.pose, { nod: 2.3, tilt: 1.05, squat: 6, open: 0.45, duration: 1.25, ease: 'sine.inOut', repeat: -1, yoyo: true });
    this.sleeping = true;
  }

  get asleep() {
    return this.sleeping && this.pose.eyes > 0.95;
  }

  /** The wrestler has stamped: if he was asleep, he jumps up and looks around for the enemy. Tells whether he was. */
  jolt() {
    if (!this.asleep) return false;
    this.begin()
      .to(this.pose, { eyes: 0, wide: 1, open: 1, nod: -0.8, tilt: 0, squat: 0, duration: 0.06, ease: 'power2.out' }, 0)
      .to(this.pose, { hop: 15, duration: 0.15, ease: 'power2.out' }, 0)
      .to(this.pose, { hop: 0, duration: 0.15, ease: 'power2.in' }, 0.15)
      .call(() => void (this.squat.speed += 120), undefined, 0.3)
      .to(this.pose, { look: -1, duration: 0.12 }, 0.42)
      .to(this.pose, { look: 1, duration: 0.2 }, 0.85)
      .to(this.pose, { look: -0.6, duration: 0.2 }, 1.3)
      .to(this.pose, { open: 0, duration: 0.25 }, 0.7)
      .to(this.pose, { look: 0, nod: 0, wide: 0, duration: 0.4, ease: 'sine.inOut' }, 1.75);
    return true;
  }

  /** Drops what he was doing and starts something new from the pose he is in. */
  private begin() {
    if (this.sleeping) this.sleepIn = AWAKE;
    this.sleeping = false;
    this.gesture?.kill();
    gsap.killTweensOf(this.pose);
    gsap.to(this.pose, { ...CALM, duration: 0.15, overwrite: false });
    this.gestureIn = rand(3, 7);
    return (this.gesture = gsap.timeline({ defaults: { overwrite: 'auto' } }));
  }

  /** Stands exactly as painted. */
  rest() {
    if (this.gesture) {
      this.begin();
      this.gesture = null;
    }
    for (const s of [this.squat, this.hat, this.hem, this.sword]) s.rest();
    this.bend(false);
  }

  update(dt: number, wind: number) {
    this.time += dt;
    const { pose } = this;
    const jolt = this.squat.step(pose.squat, dt);
    const speed = dt ? (pose.hop - this.lastHop.y) / dt : 0;
    // Everything loose keeps going when the body stops.
    const kick = Math.max(-160, Math.min(160, speed - this.lastHop.speed)) + jolt * dt * -0.6;
    this.lastHop = { y: pose.hop, speed };
    this.hat.step(0, dt);
    this.hat.speed -= kick * 1.3;
    // The hat can fly up, not sink into the head.
    if (this.hat.value < -1) {
      this.hat.value = -1;
      this.hat.speed = Math.max(0, this.hat.speed);
    }
    this.hat.value = Math.min(9, this.hat.value);
    this.hem.step(wind * 2.6, dt);
    this.sword.step(wind * 0.8, dt);
    this.sword.speed -= kick * 0.4;

    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blinkIn = Math.random() < 0.25 ? 0.26 : rand(1.6, 4.4);
      if (!pose.eyes && !pose.wide) gsap.timeline().to(pose, { eyes: 1, duration: 0.07 }).to(pose, { eyes: 0, duration: 0.1 }, 0.1);
    }
    if (this.gesture && !this.gesture.isActive()) this.gesture = null;
    if (!this.gesture) this.gestureIn -= dt;
    this.sleepIn -= dt;
    if (!this.gesture && this.sleepIn <= 0) this.sleep();
    else if (this.gestureIn <= 0) this.glance();
    this.bend();
  }

  private bend(alive = true) {
    const { pose, time } = this;
    const on = alive ? 1 : 0;
    const breath = on * Math.sin(time * 1.7 + 0.45 * Math.sin(time * 1.7));
    const lean = on * (pose.lean + 1.3 * Math.sin(time * 0.6));
    const squat = this.squat.value;
    const rise = 1.7 * breath;
    const angle = on * (pose.tilt * 0.085 + 0.012 * Math.sin(time * 0.75 + 2));
    const cos = Math.cos(angle) - 1;
    const sin = Math.sin(angle);
    const eyes = on * (0.88 * pose.eyes - 0.32 * pose.wide);
    const look = on * pose.look;
    const nod = on * pose.nod;
    const hop = on * pose.hop;
    const hat = this.hat.value;

    const move = (p: Point, to: { x: number; y: number }) => {
      let { x, y } = p;
      y += on * (p.open * pose.open + p.sad * pose.sad);
      // Shut eyes are lines, wide ones are bigger rings.
      y += (EYES - p.y) * p.eye * eyes;
      if (pose.wide) x += (p.x - (p.x < 100 ? 86.8 : 112.5)) * p.eye * 0.32 * on * pose.wide;
      // The features slide over the head, which reads as a turn.
      x += p.face * look * 5;
      y += p.face * nod * 3.4;
      x += p.head * look * 1.8;
      const rx = x - NECK.x;
      const ry = y - NECK.y;
      x += p.head * (rx * cos - ry * sin);
      y += p.head * (rx * sin + ry * cos + nod * 2.2 + breath * 0.5);
      // Seen from below or from above, the brim goes up or down.
      y -= p.hat * hat;

      x += lean * p.hip;
      y += squat * p.hip - rise * p.chest - hop;
      x += (p.x - 100) * p.belly * 0.017 * breath;
      x += p.hem * (this.hem.value + on * 0.9 * Math.sin(p.x * 0.05 + time * 2.2));
      y -= p.sword * (this.sword.value + 0.8 * breath);
      to.x = x;
      to.y = y;
    };
    this.puppet.bend(move);
    this.paintMouth(move, on * pose.open);
  }

  /** The painting has a shut mouth: the inside of an open one is drawn over it. */
  private paintMouth(move: (p: Point, to: { x: number; y: number }) => void, open: number) {
    this.mouth.clear();
    if (open < 0.08) return;
    const at = (p: Point) => {
      const to = { x: 0, y: 0 };
      move(p, to);
      return to;
    };
    const top = EDGE.map((p) => at(p.top));
    const bottom = EDGE.map((p) => at(p.bottom));
    this.mouth.poly([...top, ...bottom.toReversed()]).fill(0x3a0b10);
    const tongue = bottom.slice(3, -3);
    const lifted = tongue.map(({ x, y }, i) => ({ x, y: y + (top[i + 3]!.y - y) * 0.45 * Math.sin((Math.PI * i) / (tongue.length - 1)) }));
    this.mouth.poly([...lifted, ...tongue.toReversed()]).fill(0xd9505a);
  }
}
