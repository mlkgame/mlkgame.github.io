import gsap from 'gsap';
import { Container, Mesh, MeshGeometry, type Texture } from 'pixi.js';

/** The painting the numbers below are measured on. sumo.png is the same picture at another size. */
const ART = { width: 1344, height: 1085 };

/** Smooth 0 to 1 while `v` goes from `a` to `b`. */
const ramp = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 1 inside an ellipse, fading to 0 between `solid` and `end` of its radius. */
const blob = (x: number, y: number, cx: number, cy: number, rx: number, ry: number, solid: number, end: number) =>
  1 - ramp(solid, end, Math.hypot((x - cx) / rx, (y - cy) / ry));
/** The eye and the cheek below it. Nothing above the lid moves, so the brow keeps its shape. */
const lid = (x: number, y: number, cx: number, rx: number, top: number) =>
  y < top ? 0 : (1 - ramp(0.55, 1, Math.abs(x - cx) / rx)) * (1 - ramp(top + 18, top + 34, y));
const rand = (min: number, max: number) => min + Math.random() * (max - min);

class Spring {
  value = 0;
  speed = 0;

  constructor(private stiffness: number, private damping: number) {}

  /** Returns the acceleration, which shakes whatever hangs on this. */
  step(target: number, dt: number) {
    const pull = (target - this.value) * this.stiffness - this.speed * this.damping;
    this.speed += pull * dt;
    this.value += this.speed * dt;
    return pull;
  }

  rest() {
    this.value = this.speed = 0;
  }
}

/** How much each part of the body moves one point of the mesh. */
interface Point {
  x: number;
  y: number;
  /** -1 on the left of the picture, 1 on the right. */
  side: number;
  /** 0 at the soles, 1 from the hips up. */
  hip: number;
  chest: number;
  belly: number;
  arm: number;
  elbow: number;
  head: number;
  face: number;
  eye: number;
  /** Under the brow: the cheek rises to this height to shut the eye. */
  eyeLine: number;
  mouth: number;
  cloth: number;
  knee: number;
  leg: number;
  shin: number;
  foot: number;
}

const NECK = { x: 690, y: 385 };
const HIP = { x: 250, y: 690 };
/** From the hip joint. */
const ANKLE = 125;

function point(x: number, y: number): Point {
  const side = x < 690 ? -1 : 1;
  // Along the arm from the shoulder (0) to the wrist (1).
  const from = side < 0 ? { x: 430, y: 400 } : { x: 925, y: 395 };
  const to = side < 0 ? { x: 215, y: 205 } : { x: 1130, y: 205 };
  const ax = to.x - from.x;
  const ay = to.y - from.y;
  const along = Math.max(0, Math.min(1, ((x - from.x) * ax + (y - from.y) * ay) / (ax * ax + ay * ay)));
  const reach = side < 0 ? 1 - ramp(400, 500, x) : ramp(850, 940, x);
  const arm = ramp(0, 1, along) * reach;
  const right = lid(x, y, 757, 22, 256);
  const left = lid(x, y, 700, 31, 263);
  const out = side * (x - 690);
  // The thigh is behind the apron, the foot is clear of it.
  const beside = ramp(240, 390 - 95 * ramp(800, 900, y), out);
  const apron = ramp(455, 530, x) * (1 - ramp(935, 1005, x));
  return {
    x,
    y,
    side,
    arm,
    // The apron hangs from the belt, so it goes down with the hips instead of being squashed.
    hip: 1 - ramp(660, 935, y) * (1 - 0.75 * apron),
    chest: (1 - ramp(450, 650, y)) * (1 - arm),
    belly: blob(x, y, 710, 555, 330, 165, 0.35, 1.15),
    elbow: 4 * along * (1 - along) * reach,
    head: blob(x, y, 650, 262, 185, 145, 0.72, 1.12),
    face: blob(x, y, 712, 285, 112, 98, 0.35, 1),
    eye: Math.max(left, right),
    eyeLine: right > left ? 256 : 263,
    mouth: blob(x, y, 737, 306, 80, 44, 0.3, 1),
    cloth: ramp(690, 940, y) * ramp(450, 520, x) * (1 - ramp(945, 1010, x)) * (1 - ramp(945, 1000, y)),
    knee: Math.exp(-(((y - 760) / 95) ** 2)) * ramp(200, 420, out),
    leg: beside * ramp(600, 730, y),
    shin: beside * ramp(700, 880, y),
    foot: ramp(850, 940, y),
  };
}

/** Grid lines, closer together where the face is. */
function lines(size: number, from: number, to: number) {
  const at: number[] = [];
  for (let v = 0; v < size; v += v >= from && v < to ? 5 : 24) at.push(v);
  return [...at, size];
}

/**
 * The sumo wrestler: one flat painting bent like a puppet. The soles stay on the podium and the palms
 * under the house; between them the body breathes, squats under a landing, shifts its weight and stomps.
 */
export class Wrestler {
  readonly view = new Container();
  /** A foot has hit the podium; -1 for the left of the picture, 1 for the right. */
  onStomp?: (side: number) => void;

  private points: Point[] = [];
  private positions: Float32Array;
  private geometry: MeshGeometry;
  private scale: number;

  /** What gestures aim at. The springs below give it weight. */
  private pose = { squat: 0, lean: 0, tilt: 0, look: 0, nod: 0, eyes: 0, grin: 0, stepL: 0, stepR: 0 };
  private squat = new Spring(190, 13);
  private belly = new Spring(300, 6.5);
  private cloth = new Spring(46, 2.6);
  private headLag = new Spring(150, 10);
  private lastLean = { x: 0, speed: 0 };
  private time = 0;
  private blinkIn = 2;
  private gestureIn = 3;
  private gesture: gsap.core.Timeline | null = null;
  /** Floors on the hands, eased. */
  private load = 0;

  constructor(texture: Texture, width: number) {
    this.scale = width / ART.width;
    const xs = lines(ART.width, 640, 806);
    const ys = lines(ART.height, 230, 350);
    const uvs: number[] = [];
    for (const y of ys) {
      for (const x of xs) {
        this.points.push(point(x, y));
        uvs.push(x / ART.width, y / ART.height);
      }
    }
    const indices: number[] = [];
    for (let j = 0; j < ys.length - 1; j++) {
      for (let i = 0; i < xs.length - 1; i++) {
        const a = j * xs.length + i;
        const b = a + xs.length;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    this.positions = new Float32Array(this.points.length * 2);
    this.geometry = new MeshGeometry({ positions: this.positions, uvs: new Float32Array(uvs), indices: new Uint32Array(indices) });
    this.bend();
    const mesh = new Mesh({ geometry: this.geometry, texture });
    mesh.scale.set(this.scale);
    this.view.addChild(mesh);
  }

  /** How far the palms, and the house on them, are below their usual height. In scene units. */
  get dip() {
    return this.palms * this.scale;
  }

  private get palms() {
    return this.squat.value * 0.66;
  }

  /** The house has left the crane: he looks up and gets ready. */
  brace() {
    this.stopGesture();
    this.gesture = gsap.timeline()
      .to(this.pose, { tilt: -1, nod: -1, look: 0.2, squat: -12, duration: 0.2, ease: 'power2.out' })
      .to(this.pose, { tilt: 0, nod: 0, look: 0, squat: 0, duration: 0.5, ease: 'sine.inOut' }, 0.42);
  }

  /** A house has landed on the tower. The higher the tower, the more of the blow it takes itself. */
  hit(floors: number) {
    const power = Math.max(0.55, 1 - floors * 0.05);
    this.squat.speed += 1500 * power;
    this.wince(0.2, 0.9);
  }

  /** The tower falls: he ducks with his eyes shut, then peeks out. */
  duck() {
    this.stopGesture();
    this.squat.speed += 900;
    this.gesture = gsap.timeline()
      .to(this.pose, { squat: 60, tilt: 0.8, nod: 1, look: -1, duration: 0.16, ease: 'power2.out' }, 0)
      .to(this.pose, { eyes: 1, duration: 0.08 }, 0)
      .to(this.pose, { eyes: 0, duration: 0.12 }, 0.95)
      .to(this.pose, { look: 1, tilt: -0.5, duration: 0.3, ease: 'sine.inOut' }, 1.05)
      .to(this.pose, { squat: 0, tilt: 0, nod: 0, look: 0, duration: 0.6, ease: 'sine.inOut' }, 1.6);
  }

  /** The prize: he pumps the house up twice. */
  cheer() {
    this.stopGesture();
    this.gesture = gsap.timeline().to(this.pose, { grin: 1, duration: 0.2 }, 0);
    this.pump(this.gesture, 0, 62);
    this.pump(this.gesture, 0.62, 62);
    this.gesture.to(this.pose, { grin: 0, duration: 0.4 }, 1.6);
  }

  private pump(line: gsap.core.Timeline, at: number, depth: number) {
    line
      .to(this.pose, { squat: depth, nod: 0.5, duration: 0.26, ease: 'sine.inOut' }, at)
      .to(this.pose, { squat: -depth * 0.45, nod: -0.8, duration: 0.16, ease: 'power2.in' }, at + 0.28)
      .to(this.pose, { squat: 0, nod: 0, duration: 0.3, ease: 'sine.inOut' }, at + 0.5);
  }

  /** Lifts a foot and stamps, as before a bout. */
  private stomp(side: number) {
    const foot = side < 0 ? 'stepL' : 'stepR';
    this.gesture = gsap.timeline()
      .to(this.pose, { lean: -side * 46, tilt: -side * 0.7, squat: 14, duration: 0.45, ease: 'sine.inOut' })
      .to(this.pose, { [foot]: 1, duration: 0.42, ease: 'sine.out' }, 0.25)
      .to(this.pose, { [foot]: 0, duration: 0.13, ease: 'power2.in' }, 0.85)
      .call(() => {
        this.squat.speed += 620;
        this.wince(0.1, 0.6);
        this.onStomp?.(side);
      }, undefined, 0.98)
      .to(this.pose, { lean: 0, tilt: 0, squat: 0, duration: 0.45, ease: 'sine.inOut' }, 1);
  }

  private glance(side: number) {
    this.gesture = gsap.timeline()
      .to(this.pose, { look: side, tilt: side * 0.6, lean: side * 16, duration: 0.4, ease: 'sine.inOut' })
      .to(this.pose, { look: 0, tilt: 0, lean: 0, duration: 0.5, ease: 'sine.inOut' }, rand(1.2, 1.9));
  }

  private wince(seconds: number, grin: number) {
    gsap.timeline()
      .to(this.pose, { eyes: 1, grin, duration: 0.05 })
      .to(this.pose, { eyes: 0, grin: 0, duration: 0.14 }, 0.05 + seconds);
  }

  private stopGesture() {
    this.gesture?.kill();
    this.gesture = null;
    gsap.killTweensOf(this.pose);
    gsap.to(this.pose, { lean: 0, tilt: 0, look: 0, nod: 0, eyes: 0, grin: 0, stepL: 0, stepR: 0, duration: 0.18 });
    this.gestureIn = rand(3, 6);
  }

  /** Stands exactly as painted. */
  rest() {
    if (this.gesture) this.stopGesture();
    for (const s of [this.squat, this.belly, this.cloth, this.headLag]) s.rest();
    this.bend(false);
  }

  update(dt: number, wind: number, floors: number) {
    this.time += dt;
    this.load += (Math.min(1, floors / 8) - this.load) * Math.min(1, dt * 3);
    const { pose } = this;

    const jolt = this.squat.step(pose.squat + this.load * 16, dt);
    this.belly.step(0, dt);
    this.belly.speed -= jolt * dt * 0.42;
    this.headLag.step(0, dt);
    this.headLag.speed -= jolt * dt * 0.24;
    const speed = dt ? (pose.lean - this.lastLean.x) / dt : 0;
    this.cloth.step(wind * 13, dt);
    this.cloth.speed -= Math.max(-900, Math.min(900, speed - this.lastLean.speed)) * 0.7;
    this.lastLean = { x: pose.lean, speed };

    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blinkIn = Math.random() < 0.2 ? 0.28 : rand(1.8, 4.6);
      if (!pose.eyes) gsap.timeline().to(pose, { eyes: 1, duration: 0.07 }).to(pose, { eyes: 0, duration: 0.11 }, 0.1);
    }
    if (this.gesture && !this.gesture.isActive()) this.gesture = null;
    if (!this.gesture) this.gestureIn -= dt;
    if (this.gestureIn <= 0) {
      this.gestureIn = rand(2.5, 5.5);
      const side = Math.random() < 0.5 ? -1 : 1;
      const roll = Math.random();
      if (roll < 0.4) this.glance(side);
      else if (roll < 0.75) this.stomp(side);
      else this.pump((this.gesture = gsap.timeline()), 0, 44);
    }
    this.bend();
  }

  private bend(alive = true) {
    const { pose, time, positions, load } = this;
    const on = alive ? 1 : 0;
    // In quickly, out slowly; heavier with every floor.
    const breath = on * Math.sin(time * (1.9 + load) + 0.45 * Math.sin(time * (1.9 + load)));
    const tremble = on * load * (Math.sin(time * 41) + Math.sin(time * 57)) * 1.4;
    const squat = this.squat.value;
    const palms = this.palms;
    const lean = on * (pose.lean + 9 * Math.sin(time * 0.8));
    const rise = 13 * breath;
    const jiggle = this.belly.value;
    const cloth = this.cloth.value;
    const angle = on * (pose.tilt * 0.075 + 0.022 * Math.sin(time * 0.95 + 1));
    const cos = Math.cos(angle) - 1;
    const sin = Math.sin(angle);
    // Shorter arms push the elbows out.
    const flex = palms - squat + rise;

    this.points.forEach((p, i) => {
      let { x, y } = p;
      if (p.face) {
        y += (p.eyeLine - p.y) * p.eye * pose.eyes * 0.84;
        x += (p.x - 737) * p.mouth * pose.grin * 0.12;
        y += (p.y - 306) * p.mouth * pose.grin * 0.16;
        // The features slide over the head, which reads as a turn.
        x += p.face * pose.look * 15;
        y += p.face * (pose.nod * 11 + rise * 0.15);
      }
      if (p.head) {
        const rx = x - NECK.x;
        const ry = y - NECK.y;
        x += p.head * (rx * cos - ry * sin + lean * 0.15);
        y += p.head * (rx * sin + ry * cos + this.headLag.value);
      }
      const bodyX = lean * p.hip;
      const bodyY = squat * p.hip - rise * p.chest;
      x += bodyX * (1 - p.arm) + tremble * p.elbow;
      y += bodyY * (1 - p.arm) + palms * p.arm;
      x += p.side * p.elbow * flex * 0.3;
      y += p.elbow * flex * 0.35;

      x += (p.x - 710) * p.belly * (0.034 * breath + 0.0011 * jiggle);
      y += p.belly * ((p.y - 520) * 0.03 * breath + jiggle);

      x += p.side * p.knee * squat * 0.42;
      if (p.cloth) {
        const wave = Math.sin(p.x * 0.012 + time * 2.6);
        x += p.cloth * cloth;
        y += p.cloth * (on * wave * 5 + Math.abs(cloth) * -0.12 + jiggle * 0.3);
      }
      const step = p.side < 0 ? pose.stepL : pose.stepR;
      if (step && p.leg) {
        const turn = 0.15 * step;
        // The foot follows the ankle and stays almost level.
        const reach = p.x - (690 + p.side * HIP.x);
        const ox = reach + (p.side * ANKLE - reach) * p.foot * 0.75;
        const oy = p.y - HIP.y;
        x += p.leg * p.side * oy * turn;
        y -= p.leg * p.side * ox * turn + p.shin * 46 * step;
      }
      positions[i * 2] = x;
      positions[i * 2 + 1] = y;
    });
    this.geometry.getBuffer('aPosition').update();
  }
}
