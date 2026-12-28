const GRAVITY = 4200;

/** A damped pendulum driven by the way its pivot moves. The angle is measured from the vertical. */
export class Pendulum {
  angle = 0;
  speed = 0;
  private last: { x: number; y: number; vx: number; vy: number } | null = null;

  constructor(private length: number, private damping: number) {}

  /** Hangs straight, as if nothing had ever moved. */
  rest() {
    this.angle = this.speed = 0;
    this.last = null;
    return 0;
  }

  step(x: number, y: number, wind: number, dt: number) {
    const { last, length } = this;
    const vx = last ? (x - last.x) / dt : 0;
    const vy = last ? (y - last.y) / dt : 0;
    const limit = (a: number) => Math.max(-9000, Math.min(9000, a));
    const ax = last ? limit((vx - last.vx) / dt) : 0;
    const ay = last ? limit((vy - last.vy) / dt) : 0;
    this.last = { x, y, vx, vy };
    // In free fall the weight is gone and the pendulum floats; a hard stop makes it heavier.
    const weight = Math.max(0, Math.min(3 * GRAVITY, GRAVITY - ay));
    const pull = (ax * Math.cos(this.angle) - weight * Math.sin(this.angle)) / length;
    this.speed += (pull - this.damping * this.speed + wind) * dt;
    this.angle = Math.max(-1.2, Math.min(1.2, this.angle + this.speed * dt));
    return this.angle;
  }
}
