import { ramp } from '../../engine/ramp';

/** A painted fire, in pixels of the painting. */
export interface FireSpot {
  /** The piece of the painting that burns: left, top, width, height. It has room above the flames for sparks. */
  box: [x: number, y: number, width: number, height: number];
  /** The rim of the brazier from left to right: flames above it, embers below. */
  rim: [x: number, y: number][];
  /** Bright things that are not fire: an outline to leave as painted. */
  calm?: [x: number, y: number][];
  /** 1 for flames about 90 pixels high. */
  size: number;
}

/** Fire that dims turns orange, not grey: red hardly fades, blue goes first. */
const COOLING = [0.1, 1.1, 2.4];
const SIZE = 128;
const MASK = SIZE - 1;

/** Smooth noise that repeats every 128 pixels. */
function cloud(cell: number) {
  const n = SIZE / cell;
  const dots = Float32Array.from({ length: n * n }, () => Math.random());
  const out = new Float32Array(SIZE * SIZE);
  const ease = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = Math.floor(x / cell);
      const j = Math.floor(y / cell);
      const u = ease(x / cell - i);
      const v = ease(y / cell - j);
      const dot = (a: number, b: number) => dots[((j + b) % n) * n + ((i + a) % n)]!;
      out[y * SIZE + x] = (dot(0, 0) * (1 - u) + dot(1, 0) * u) * (1 - v) + (dot(0, 1) * (1 - u) + dot(1, 1) * u) * v;
    }
  }
  return out;
}

const wide = cloud(32);
const fine = cloud(16);
const at = (noise: Float32Array, x: number, y: number) => {
  const j = Math.floor(y);
  const v = y - j;
  const i = Math.round(x) & MASK;
  return noise[(j & MASK) * SIZE + i]! * (1 - v) + noise[((j + 1) & MASK) * SIZE + i]! * v;
};

interface Cell {
  x: number;
  y: number;
  /** Height above the rim. */
  up: number;
  /** How much the painted flame moves here, and how much of it shines through the bars. */
  flame: number;
  ember: number;
  /** Room for new tongues of flame. */
  room: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
}

/**
 * Sets a painted fire alight. Only what is as bright as fire moves, so the flag and the wall behind stay as painted:
 * the flames are drawn from places that drift upwards, new tongues rise over them, and sparks fly off.
 */
export class Fire {
  readonly view = document.createElement('canvas');
  private paper: CanvasRenderingContext2D;
  private from: Uint8ClampedArray;
  private to: ImageData;
  private cells: Cell[] = [];
  private sparks: Spark[] = [];
  private seed = Math.random() * 500;

  constructor(painting: HTMLImageElement, private spot: FireSpot) {
    const [left, top, width, height] = spot.box;
    this.view.width = width;
    this.view.height = height;
    this.view.style.cssText = `left:${left}px;top:${top}px`;
    this.paper = this.view.getContext('2d', { willReadFrequently: true })!;
    this.paper.drawImage(painting, left, top, width, height, 0, 0, width, height);
    this.from = this.paper.getImageData(0, 0, width, height).data;
    this.to = this.paper.createImageData(width, height);
    this.findFlames();
    this.paper.clearRect(0, 0, width, height);
  }

  private findFlames() {
    const { box: [left, top, width, height], rim, calm, size } = this.spot;
    const hot = new Float32Array(width * height);
    const outline = new Path2D();
    calm?.forEach(([x, y]) => outline.lineTo(x - left, y - top));
    for (let i = 0; i < hot.length; i++) {
      if (calm && this.paper.isPointInPath(outline, i % width, Math.floor(i / width))) continue;
      hot[i] = ramp(70, 125, this.from[i * 4 + 1]!) * ramp(20, 90, this.from[i * 4]! - this.from[i * 4 + 2]!);
    }
    const near = 4;
    const first = rim[0]![0];
    const last = rim.at(-1)![0];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const px = left + x;
        const next = Math.max(1, rim.findIndex(([rx]) => rx >= px));
        const [ax, ay] = rim[next - 1]!;
        const [bx, by] = rim[next]!;
        const up = ay + ((by - ay) * Math.max(0, Math.min(1, (px - ax) / (bx - ax)))) - (top + y);
        const side = ramp(first - 2, first + 14, px) * (1 - ramp(last - 14, last + 2, px)) * Math.min(1, x / 6, (width - x) / 6);
        if (!side || up < -46 * size || up > 125 * size) continue;
        // The flame reaches a little past what is painted, so that its edge can move.
        let sum = 0;
        for (let j = -near; j <= near; j += 2) {
          for (let i = -near; i <= near; i += 2) {
            const X = Math.max(0, Math.min(width - 1, x + i));
            const Y = Math.max(0, Math.min(height - 1, y + j));
            sum += hot[Y * width + X]!;
          }
        }
        const flame = side * Math.min(1, (sum / 25) * 1.8) * ramp(2, 16 * size, up);
        const ember = hot[y * width + x]! * ramp(-46 * size, -34 * size, up) * (1 - ramp(0, 12 * size, up));
        const middle = (px - (first + last) / 2) / ((last - first) / 2);
        const room = side * ramp(0, 16 * size, up) * Math.max(0, 1 - middle * middle);
        if (flame > 0.01 || ember > 0.01 || room > 0.01) this.cells.push({ x, y, up, flame, ember, room });
      }
    }
  }

  update(time: number, dt: number) {
    const { from, to, spot: { box: [, , width, height], size } } = this;
    const out = to.data;
    out.fill(0);
    const t = time + this.seed;
    const k = 1 / size;
    const gutter = 0.9 + 0.1 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7);
    for (const { x, y, up, flame, ember, room } of this.cells) {
      const o = (y * width + x) * 4;
      const slow = at(wide, x * k * 0.9, y * k * 0.7 + t * 58);
      const quick = at(fine, x * k + 40, y * k * 0.62 + t * 92);
      const free = flame * ramp(0, 60, up * k);
      const sx = Math.max(0, Math.min(width - 1.01, x + (slow - 0.5) * 22 * size * (0.25 * flame + free) + (quick - 0.5) * 9 * size * flame));
      const sy = Math.max(0, Math.min(height - 1.01, y + (quick - 0.42) * 22 * size * (0.3 * flame + free)));
      const i = Math.floor(sx);
      const j = Math.floor(sy);
      const u = sx - i;
      const v = sy - j;
      const p = (j * width + i) * 4;
      const q = p + width * 4;
      const light = 1 + flame * (quick - 0.42) * 0.55 + ember * (gutter - 0.9 + (slow - 0.5) * 0.5);
      const tongue = room * Math.max(0, Math.min(1, (slow * 0.6 + quick * 0.75 - 0.42 - (up * k) / 135) * 2.6));
      const cover = Math.max(Math.min(1, flame * 1.6), ember, tongue);
      for (let c = 0; c < 3; c++) {
        const paint = (from[p + c]! * (1 - u) + from[p + 4 + c]! * u) * (1 - v) + (from[q + c]! * (1 - u) + from[q + 4 + c]! * u) * v;
        const glow = c === 0 ? 255 : c === 1 ? 70 + 165 * tongue : 10 + 80 * tongue * tongue;
        // Tongues only ever add light.
        const lit = paint * (light > 1 ? light : Math.max(0, 1 - (1 - light) * COOLING[c]!));
        out[o + c] = Math.max(lit, lit * (1 - tongue) + glow * tongue);
      }
      // Fire brightens from orange to yellow to white and is never green.
      out[o + 1] = Math.min(out[o + 1]!, out[o]! * 0.95);
      out[o + 3] = cover * 255;
    }
    this.paper.putImageData(to, 0, 0);
    this.fly(dt);
  }

  private fly(dt: number) {
    const { paper, spot: { box: [left, top], rim, size } } = this;
    const first = rim[0]!;
    const last = rim.at(-1)!;
    if (Math.random() < dt * 11 * size) {
      const a = 0.2 + Math.random() * 0.6;
      this.sparks.push({
        x: first[0] + (last[0] - first[0]) * a - left, y: first[1] + (last[1] - first[1]) * a - top - 30 * size,
        vx: Math.random() * 30 - 10, vy: -(60 + Math.random() * 70) * size, age: 0, life: 0.7 + Math.random() * 1.1, size: (0.8 + Math.random() * 1.3) * Math.sqrt(size),
      });
    }
    this.sparks = this.sparks.filter((s) => (s.age += dt) < s.life);
    for (const s of this.sparks) {
      s.x += (s.vx + 26 * Math.sin(s.age * 7 + s.life * 20)) * dt;
      s.y += s.vy * dt;
      const left = 1 - s.age / s.life;
      paper.fillStyle = `rgba(255,${Math.round(130 + 110 * left)},${Math.round(40 + 90 * left)},${Math.min(1, left * 2)})`;
      paper.beginPath();
      paper.arc(s.x, s.y, s.size * (0.5 + 0.5 * left), 0, 7);
      paper.fill();
    }
  }
}
