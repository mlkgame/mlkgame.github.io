import { Container, Mesh, MeshGeometry, type Texture } from 'pixi.js';

/** Smooth 0 to 1 while `v` goes from `a` to `b`. */
export const ramp = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The area under `ramp` up to `v`: something whose speed follows the ramp has gone this far. */
export const rampSum = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return (b - a) * (t ** 3 - t ** 4 / 2) + Math.max(0, v - b);
};

/** 1 inside an ellipse, fading to 0 between `solid` and `end` of its radius. */
export const blob = (x: number, y: number, cx: number, cy: number, rx: number, ry: number, solid: number, end: number) =>
  1 - ramp(solid, end, Math.hypot((x - cx) / rx, (y - cy) / ry));

/** Grid lines `wide` apart, and `fine` apart where the face is. */
export function lines(size: number, wide: number, from: number, to: number, fine: number) {
  const at: number[] = [];
  for (let v = 0; v < size; v += v >= from && v < to ? fine : wide) at.push(v);
  return [...at, size];
}

export class Spring {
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

/** One flat painting on a grid whose points can be moved. */
export class Puppet<P> {
  readonly view = new Container();
  private positions: Float32Array;
  private geometry: MeshGeometry;
  private points: P[] = [];

  /** `art` is the size the grid and `point` are measured in, whatever the size of the texture. */
  constructor(texture: Texture, art: { width: number; height: number }, scale: number, xs: number[], ys: number[], point: (x: number, y: number) => P) {
    const uvs: number[] = [];
    const positions: number[] = [];
    for (const y of ys) {
      for (const x of xs) {
        this.points.push(point(x, y));
        positions.push(x, y);
        uvs.push(x / art.width, y / art.height);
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
    this.positions = new Float32Array(positions);
    this.geometry = new MeshGeometry({ positions: this.positions, uvs: new Float32Array(uvs), indices: new Uint32Array(indices) });
    const mesh = new Mesh({ geometry: this.geometry, texture });
    mesh.scale.set(scale);
    this.view.addChild(mesh);
  }

  /** `place` tells where every point goes, by writing it to `to`. */
  bend(place: (point: P, to: { x: number; y: number }) => void) {
    const to = { x: 0, y: 0 };
    this.points.forEach((p, i) => {
      place(p, to);
      this.positions[i * 2] = to.x;
      this.positions[i * 2 + 1] = to.y;
    });
    this.geometry.getBuffer('aPosition').update();
  }
}
